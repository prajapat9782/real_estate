import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsOptional,
  IsString,
  Length,
  MaxLength,
} from 'class-validator';
import { ILike, Repository } from 'typeorm';
import { AuthService } from '../auth/auth.service';
import { AuthModule } from '../auth/auth.module';
import { type AuthUser, CurrentUser, Roles } from '../common/decorators';
import { EnquiryStatus, PropertyStatus, Role } from '../common/enums';
import { paginated, PaginationQuery } from '../common/pagination';
import { Enquiry } from '../enquiries/enquiry.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { Property } from '../properties/entities/property.entity';
import { PropertiesModule } from '../properties/properties.module';
import { PropertiesService } from '../properties/properties.service';
import { mapProperty } from '../properties/property.mapper';
import { StorageService } from '../storage/storage.service';
import { User } from '../users/user.entity';
import { toProfile } from '../users/users.module';

class AdminPropertiesQuery extends PaginationQuery {
  @ApiPropertyOptional({ enum: PropertyStatus, default: PropertyStatus.PENDING })
  @IsOptional() @IsEnum(PropertyStatus)
  status: PropertyStatus = PropertyStatus.PENDING;
}

class RejectDto {
  @ApiProperty({ example: 'Photos are not clear. Please upload real photos of the room.' })
  @IsString() @Length(5, 300)
  reason!: string;
}

class AdminUsersQuery extends PaginationQuery {
  @ApiPropertyOptional({ description: 'Search by phone or name' }) @IsOptional() @IsString() @MaxLength(50) q?: string;
  @ApiPropertyOptional({ enum: Role }) @IsOptional() @IsEnum(Role) role?: Role;
}

class AdminUpdateUserDto {
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isBlocked?: boolean;
  @ApiPropertyOptional() @IsOptional() @IsBoolean() isSellerVerified?: boolean;
  @ApiPropertyOptional({ enum: Role, isArray: true })
  @IsOptional() @IsArray() @ArrayMinSize(1) @IsEnum(Role, { each: true })
  roles?: Role[];
}

class AdminEnquiriesQuery extends PaginationQuery {
  @ApiPropertyOptional({ enum: EnquiryStatus }) @IsOptional() @IsEnum(EnquiryStatus) status?: EnquiryStatus;
}

class UpdateEnquiryDto {
  @ApiPropertyOptional({ enum: EnquiryStatus }) @IsOptional() @IsEnum(EnquiryStatus) status?: EnquiryStatus;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(2000) supportNotes?: string;
}

@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(Property) private readonly properties: Repository<Property>,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Enquiry) private readonly enquiries: Repository<Enquiry>,
    private readonly propertiesService: PropertiesService,
    private readonly notifications: NotificationsService,
    private readonly auth: AuthService,
    private readonly storage: StorageService,
  ) {}

  async dashboard() {
    const byStatus: { status: PropertyStatus; count: string }[] = await this.properties
      .createQueryBuilder('p')
      .select('p.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .groupBy('p.status')
      .getRawMany();
    const byCity: { city: string; count: string }[] = await this.properties
      .createQueryBuilder('p')
      .select('p.city', 'city')
      .addSelect('COUNT(*)', 'count')
      .where('p.status = :s', { s: PropertyStatus.ACTIVE })
      .groupBy('p.city')
      .getRawMany();

    return {
      properties: Object.fromEntries(byStatus.map((r) => [r.status, Number(r.count)])),
      activeByCity: Object.fromEntries(byCity.map((r) => [r.city, Number(r.count)])),
      users: await this.users.count(),
      newEnquiries: await this.enquiries.count({ where: { status: EnquiryStatus.NEW } }),
    };
  }

  /** Approval queue. Oldest pending first so nobody waits too long. */
  async listProperties(q: AdminPropertiesQuery) {
    const [rows, total] = await this.properties.findAndCount({
      where: { status: q.status },
      relations: { images: true, owner: true },
      order: { createdAt: q.status === PropertyStatus.PENDING ? 'ASC' : 'DESC' },
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    const items = rows.map((p) => ({
      ...mapProperty(this.storage, p, { privateView: true }),
      seller: p.owner ? toProfile(p.owner) : null,
    }));
    return paginated(items, total, q.page, q.limit);
  }

  async getProperty(id: string) {
    const p = await this.propertiesService.findWithImages(id);
    return { ...mapProperty(this.storage, p, { privateView: true }), seller: p.owner ? toProfile(p.owner) : null };
  }

  async approve(id: string) {
    const p = await this.properties.findOne({ where: { id } });
    if (!p) throw new NotFoundException('Property not found');
    if (p.status !== PropertyStatus.PENDING) throw new BadRequestException(`Listing is ${p.status}, not pending`);
    await this.properties.update({ id }, { status: PropertyStatus.ACTIVE, approvedAt: new Date(), rejectionReason: null });
    await this.notifications.sendToUser(p.ownerId, {
      title: 'Listing approved 🎉',
      body: `"${p.title}" is now live`,
      data: { type: 'listing_approved', propertyId: p.id },
    });
    // Buyers who asked to be told about places like this one
    await this.propertiesService.notifySavedSearches(id).catch(() => 0);
    return { id, status: PropertyStatus.ACTIVE };
  }

  async reject(id: string, reason: string) {
    const p = await this.properties.findOne({ where: { id } });
    if (!p) throw new NotFoundException('Property not found');
    if (p.status !== PropertyStatus.PENDING) throw new BadRequestException(`Listing is ${p.status}, not pending`);
    await this.properties.update({ id }, { status: PropertyStatus.REJECTED, rejectionReason: reason });
    await this.notifications.sendToUser(p.ownerId, {
      title: 'Listing needs changes',
      body: reason,
      data: { type: 'listing_rejected', propertyId: p.id },
    });
    return { id, status: PropertyStatus.REJECTED, reason };
  }

  async listUsers(q: AdminUsersQuery) {
    const qb = this.users.createQueryBuilder('u').orderBy('u.createdAt', 'DESC');
    if (q.q) qb.andWhere('(u.phone ILIKE :q OR u.name ILIKE :q)', { q: `%${q.q.replace(/[\\%_]/g, '\\$&')}%` });
    if (q.role) qb.andWhere(':role = ANY(u.roles)', { role: q.role });
    const [rows, total] = await qb.skip((q.page - 1) * q.limit).take(q.limit).getManyAndCount();
    return paginated(rows.map((u) => ({ ...toProfile(u), isBlocked: u.isBlocked, lastLoginAt: u.lastLoginAt })), total, q.page, q.limit);
  }

  async updateUser(admin: AuthUser, id: string, dto: AdminUpdateUserDto) {
    const u = await this.users.findOne({ where: { id } });
    if (!u) throw new NotFoundException('User not found');
    if (id === admin.id && (dto.isBlocked || (dto.roles && !dto.roles.includes(Role.ADMIN)))) {
      throw new BadRequestException('You cannot block yourself or remove your own admin role');
    }
    if (dto.isSellerVerified !== undefined) u.isSellerVerified = dto.isSellerVerified;
    if (dto.roles) u.roles = [...new Set(dto.roles)];
    if (dto.isBlocked !== undefined) u.isBlocked = dto.isBlocked;
    await this.users.save(u);

    if (dto.isBlocked) {
      await this.auth.revokeAll(u.id);
      // Hide a blocked seller's live listings
      await this.properties.update({ ownerId: u.id, status: PropertyStatus.ACTIVE }, { status: PropertyStatus.PAUSED });
    }
    return { ...toProfile(u), isBlocked: u.isBlocked };
  }

  async listEnquiries(q: AdminEnquiriesQuery) {
    const [rows, total] = await this.enquiries.findAndCount({
      where: q.status ? { status: q.status } : {},
      relations: { property: true, user: true },
      order: { createdAt: 'DESC' },
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    const items = rows.map((e) => ({
      id: e.id,
      status: e.status,
      channel: e.channel,
      message: e.message,
      supportNotes: e.supportNotes,
      createdAt: e.createdAt,
      buyer: e.user ? { id: e.user.id, name: e.user.name, phone: e.user.phone } : null,
      property: e.property
        ? { id: e.property.id, listingNo: e.property.listingNo, title: e.property.title, city: e.property.city, locality: e.property.locality, ownerId: e.property.ownerId }
        : null,
    }));
    return paginated(items, total, q.page, q.limit);
  }

  async updateEnquiry(id: string, dto: UpdateEnquiryDto) {
    const e = await this.enquiries.findOne({ where: { id } });
    if (!e) throw new NotFoundException('Enquiry not found');
    if (dto.status) e.status = dto.status;
    if (dto.supportNotes !== undefined) e.supportNotes = dto.supportNotes;
    await this.enquiries.save(e);
    return { id: e.id, status: e.status, supportNotes: e.supportNotes };
  }
}

@ApiTags('Admin')
@ApiBearerAuth()
@Roles(Role.ADMIN)
@Controller({ path: 'admin', version: '1' })
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('dashboard')
  dashboard() {
    return this.admin.dashboard();
  }

  @Get('properties')
  listProperties(@Query() q: AdminPropertiesQuery) {
    return this.admin.listProperties(q);
  }

  @Get('properties/:id')
  getProperty(@Param('id', ParseUUIDPipe) id: string) {
    return this.admin.getProperty(id);
  }

  @Post('properties/:id/approve')
  approve(@Param('id', ParseUUIDPipe) id: string) {
    return this.admin.approve(id);
  }

  @Post('properties/:id/reject')
  reject(@Param('id', ParseUUIDPipe) id: string, @Body() dto: RejectDto) {
    return this.admin.reject(id, dto.reason);
  }

  @Get('users')
  listUsers(@Query() q: AdminUsersQuery) {
    return this.admin.listUsers(q);
  }

  @Patch('users/:id')
  updateUser(@CurrentUser() admin: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: AdminUpdateUserDto) {
    return this.admin.updateUser(admin, id, dto);
  }

  /** Support team works on these. */
  @Roles(Role.ADMIN, Role.SUPPORT)
  @Get('enquiries')
  listEnquiries(@Query() q: AdminEnquiriesQuery) {
    return this.admin.listEnquiries(q);
  }

  @Roles(Role.ADMIN, Role.SUPPORT)
  @Patch('enquiries/:id')
  updateEnquiry(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateEnquiryDto) {
    return this.admin.updateEnquiry(id, dto);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([Property, User, Enquiry]), PropertiesModule, AuthModule],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
