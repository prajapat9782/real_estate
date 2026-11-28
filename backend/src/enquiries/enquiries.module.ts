import {
  Body,
  Controller,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Post,
  Query,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { IsEnum, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';
import { MoreThan, Repository } from 'typeorm';
import { type AuthUser, CurrentUser } from '../common/decorators';
import { EnquiryChannel, PropertyStatus } from '../common/enums';
import { paginated, PaginationQuery } from '../common/pagination';
import { Property } from '../properties/entities/property.entity';
import { Enquiry } from './enquiry.entity';

export class CreateEnquiryDto {
  @ApiProperty() @IsUUID() propertyId!: string;

  @ApiProperty({ enum: EnquiryChannel, description: 'Which button the buyer tapped' })
  @IsEnum(EnquiryChannel)
  channel!: EnquiryChannel;

  @ApiPropertyOptional({ example: 'Is a single room available from 1 Dec?' })
  @IsOptional() @IsString() @MaxLength(500)
  message?: string;
}

@Injectable()
export class EnquiriesService {
  constructor(
    private readonly config: ConfigService,
    @InjectRepository(Enquiry) private readonly enquiries: Repository<Enquiry>,
    @InjectRepository(Property) private readonly properties: Repository<Property>,
  ) {}

  /**
   * Called when a buyer taps "Call Support" / "WhatsApp" / sends the form.
   * Logs the lead for the support team and returns the number + a prefilled WhatsApp text.
   * Repeated taps within 1 hour on the same property reuse the same enquiry.
   */
  async create(user: AuthUser, dto: CreateEnquiryDto) {
    const p = await this.properties.findOne({ where: { id: dto.propertyId, status: PropertyStatus.ACTIVE } });
    if (!p) throw new NotFoundException('Property not found');

    let enquiry = await this.enquiries.findOne({
      where: { userId: user.id, propertyId: p.id, createdAt: MoreThan(new Date(Date.now() - 3600_000)) },
    });
    if (!enquiry) {
      enquiry = await this.enquiries.save(
        this.enquiries.create({ userId: user.id, propertyId: p.id, channel: dto.channel, message: dto.message ?? null }),
      );
      await this.properties.increment({ id: p.id }, 'enquiriesCount', 1);
    } else if (dto.message) {
      enquiry.message = dto.message;
      await this.enquiries.save(enquiry);
    }

    const whatsapp = this.config.getOrThrow<string>('SUPPORT_WHATSAPP');
    const text = `Hi, I want to know about property #${p.listingNo} (${p.title}, ${p.locality}).`;
    return {
      enquiryId: enquiry.id,
      supportPhone: this.config.getOrThrow<string>('SUPPORT_PHONE'),
      whatsappUrl: `https://wa.me/${whatsapp}?text=${encodeURIComponent(text)}`,
    };
  }

  async mine(userId: string, q: PaginationQuery) {
    const [rows, total] = await this.enquiries.findAndCount({
      where: { userId },
      relations: { property: true },
      order: { createdAt: 'DESC' },
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    const items = rows.map((e) => ({
      id: e.id,
      status: e.status,
      channel: e.channel,
      message: e.message,
      createdAt: e.createdAt,
      property: e.property
        ? { id: e.property.id, listingNo: e.property.listingNo, title: e.property.title, locality: e.property.locality }
        : null,
    }));
    return paginated(items, total, q.page, q.limit);
  }
}

@ApiTags('Enquiries')
@ApiBearerAuth()
@Controller({ path: 'enquiries', version: '1' })
export class EnquiriesController {
  constructor(private readonly enquiries: EnquiriesService) {}

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateEnquiryDto) {
    return this.enquiries.create(user, dto);
  }

  @Get('mine')
  mine(@CurrentUser() user: AuthUser, @Query() q: PaginationQuery) {
    return this.enquiries.mine(user.id, q);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([Enquiry, Property])],
  controllers: [EnquiriesController],
  providers: [EnquiriesService],
})
export class EnquiriesModule {}
