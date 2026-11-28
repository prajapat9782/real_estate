import {
  Controller,
  Delete,
  Get,
  HttpCode,
  Injectable,
  Module,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { type AuthUser, CurrentUser } from '../common/decorators';
import { PropertyStatus } from '../common/enums';
import { paginated, PaginationQuery } from '../common/pagination';
import { Property } from '../properties/entities/property.entity';
import { PropertiesModule } from '../properties/properties.module';
import { PropertiesService } from '../properties/properties.service';
import { mapProperty } from '../properties/property.mapper';
import { StorageService } from '../storage/storage.service';
import { SavedProperty } from './saved-property.entity';

@Injectable()
export class SavedService {
  constructor(
    @InjectRepository(SavedProperty) private readonly saved: Repository<SavedProperty>,
    @InjectRepository(Property) private readonly properties: Repository<Property>,
    private readonly propertiesService: PropertiesService,
    private readonly storage: StorageService,
  ) {}

  async save(userId: string, propertyId: string) {
    const p = await this.properties.findOne({ where: { id: propertyId, status: PropertyStatus.ACTIVE } });
    if (!p) throw new NotFoundException('Property not found');
    const res = await this.saved
      .createQueryBuilder()
      .insert()
      .values({ userId, propertyId })
      .orIgnore()
      .returning(['userId'])
      .execute();
    if (Array.isArray(res.raw) && res.raw.length > 0) {
      await this.properties.increment({ id: propertyId }, 'savesCount', 1);
    }
  }

  async unsave(userId: string, propertyId: string) {
    const res = await this.saved.delete({ userId, propertyId });
    if (res.affected) {
      await this.properties
        .createQueryBuilder()
        .update()
        .set({ savesCount: () => 'GREATEST("savesCount" - 1, 0)' })
        .where('id = :propertyId', { propertyId })
        .execute();
    }
  }

  /** Saved listings that were later rented / paused are still returned, with their status, so the user knows. */
  async list(userId: string, q: PaginationQuery) {
    const [rows, total] = await this.saved.findAndCount({
      where: { userId },
      relations: { property: { owner: true } },
      order: { createdAt: 'DESC' },
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    const props = rows.map((r) => r.property!).filter(Boolean);
    await this.propertiesService.attachImages(props);
    const items = rows.map((r) => ({
      savedAt: r.createdAt,
      available: r.property?.status === PropertyStatus.ACTIVE,
      property: mapProperty(this.storage, r.property!, { isSaved: true }),
    }));
    return paginated(items, total, q.page, q.limit);
  }
}

@ApiTags('Saved')
@ApiBearerAuth()
@Controller({ path: 'saved', version: '1' })
export class SavedController {
  constructor(private readonly saved: SavedService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() q: PaginationQuery) {
    return this.saved.list(user.id, q);
  }

  @Put(':propertyId')
  @HttpCode(204)
  async save(@CurrentUser() user: AuthUser, @Param('propertyId', ParseUUIDPipe) id: string) {
    await this.saved.save(user.id, id);
  }

  @Delete(':propertyId')
  @HttpCode(204)
  async unsave(@CurrentUser() user: AuthUser, @Param('propertyId', ParseUUIDPipe) id: string) {
    await this.saved.unsave(user.id, id);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([SavedProperty, Property]), PropertiesModule],
  controllers: [SavedController],
  providers: [SavedService],
})
export class SavedModule {}
