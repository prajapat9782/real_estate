import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Injectable,
  Module,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  IsUrl,
  IsUUID,
  Matches,
  MaxLength,
} from 'class-validator';
import { randomUUID } from 'crypto';
import sharp from 'sharp';
import { Repository } from 'typeorm';
import { AdminBroadcast } from './admin-broadcast.entity';
import { type AuthUser, CurrentUser, Roles } from '../common/decorators';
import { Role, SELLER_ROLES } from '../common/enums';
import { paginated, PaginationQuery } from '../common/pagination';
import { NotificationsService } from '../notifications/notifications.service';
import { StorageService } from '../storage/storage.service';
import { User } from '../users/user.entity';

/** Groups an admin can broadcast to. "seller" = any seller type. */
export const BROADCAST_GROUPS = ['buyer', 'seller', 'owner', 'pg_owner', 'broker', 'builder', 'support', 'admin'] as const;

class AudienceDto {
  @ApiProperty({ enum: ['all', 'groups', 'users'] }) @IsIn(['all', 'groups', 'users']) audience!: 'all' | 'groups' | 'users';

  @ApiPropertyOptional({ enum: BROADCAST_GROUPS, isArray: true, description: 'For audience=groups' })
  @IsOptional() @IsArray() @IsIn(BROADCAST_GROUPS as readonly string[], { each: true })
  groups?: string[];

  @ApiPropertyOptional({ type: [String], description: 'For audience=users (max 1000)' })
  @IsOptional() @IsArray() @ArrayMaxSize(1000) @IsUUID('4', { each: true })
  userIds?: string[];
}

class TestTokenDto {
  @ApiProperty({ description: 'FCM registration token or Firebase installation id of a phone' })
  @IsString() @MaxLength(500) @Matches(/^[A-Za-z0-9:_\-]{20,500}$/, { message: 'That does not look like an FCM token' })
  token!: string;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(120) title?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(400) body?: string;
}

class SendBroadcastDto extends AudienceDto {
  @ApiPropertyOptional({ example: 'New PGs in Talwandi' }) @IsOptional() @IsString() @MaxLength(120) title?: string;
  @ApiPropertyOptional({ example: '12 new places were added this week. Have a look!' }) @IsOptional() @IsString() @MaxLength(400) body?: string;

  @ApiPropertyOptional({ description: 'Public https image (upload with POST /admin/notifications/image)' })
  @IsOptional() @IsUrl({ require_tld: false, protocols: ['http', 'https'] }) @MaxLength(500)
  imageUrl?: string;

  @ApiPropertyOptional({ enum: ['high', 'normal'], default: 'high' }) @IsOptional() @IsIn(['high', 'normal']) priority?: 'high' | 'normal';

  @ApiPropertyOptional({ example: '/saved', description: 'Screen to open on tap' })
  @IsOptional() @IsString() @MaxLength(200) @Matches(/^\/[A-Za-z0-9/_\-?=&.%]*$/, { message: 'route must be an app path like /saved' })
  route?: string;
}

@Injectable()
export class BroadcastService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(AdminBroadcast) private readonly history: Repository<AdminBroadcast>,
    private readonly notifications: NotificationsService,
    private readonly storage: StorageService,
  ) {}

  /** Who gets it. Blocked users never do. */
  async recipients(a: AudienceDto): Promise<string[]> {
    const qb = this.users.createQueryBuilder('u').select('u.id', 'id').where('u.isBlocked = false');
    if (a.audience === 'groups') {
      if (!a.groups?.length) throw new BadRequestException('Pick at least one group');
      const roles = new Set<string>();
      for (const g of a.groups) (g === 'seller' ? SELLER_ROLES : [g]).forEach((r) => roles.add(r));
      qb.andWhere('u.roles && ARRAY[:...roles]::users_roles_enum[]', { roles: [...roles] as Role[] });
    } else if (a.audience === 'users') {
      if (!a.userIds?.length) throw new BadRequestException('Pick at least one user');
      qb.andWhere('u.id IN (:...ids)', { ids: a.userIds });
    }
    return (await qb.getRawMany<{ id: string }>()).map((r) => r.id);
  }

  async preview(a: AudienceDto) {
    const ids = await this.recipients(a);
    return { users: ids.length, devices: await this.notifications.deviceCount(ids), pushReady: this.notifications.pushReady };
  }

  async send(admin: AuthUser, dto: SendBroadcastDto) {
    const title = dto.title?.trim() ?? '';
    const body = dto.body?.trim() ?? '';
    if (!title && !body) throw new BadRequestException('Write a title or a description');
    const ids = await this.recipients(dto);
    if (!ids.length) throw new BadRequestException('Nobody matches this audience');
    const res = await this.notifications.sendBulk(ids, {
      title,
      body,
      imageUrl: dto.imageUrl,
      priority: dto.priority ?? 'high',
      data: { type: 'broadcast', route: dto.route || '/notifications' },
    });
    const { errors: _errors, pushReady: _ready, ...counts } = res;
    await this.history.insert({
      sentBy: admin.id,
      audience: dto.audience,
      groups: dto.groups ?? [],
      title,
      body,
      imageUrl: dto.imageUrl ?? null,
      priority: dto.priority ?? 'high',
      route: dto.route ?? null,
      ...counts,
    });
    return res;
  }

  testToken(dto: TestTokenDto) {
    return this.notifications.sendToToken(dto.token.trim(), {
      title: dto.title?.trim() || 'Propzy test',
      body: dto.body?.trim() || 'If you see this, push notifications work from the backend.',
      data: { type: 'broadcast', route: '/notifications' },
    });
  }

  async list(q: PaginationQuery) {
    const [rows, total] = await this.history.findAndCount({ order: { createdAt: 'DESC' }, skip: (q.page - 1) * q.limit, take: q.limit });
    return paginated(rows, total, q.page, q.limit);
  }

  /** Resizes to ≤1024px JPEG (FCM limit is 1 MB) and returns its public URL. */
  async uploadImage(file?: Express.Multer.File) {
    if (!file) throw new BadRequestException('No image uploaded');
    let out: Buffer;
    try {
      out = await sharp(file.buffer, { failOn: 'error' }).rotate().resize({ width: 1024, height: 1024, fit: 'inside', withoutEnlargement: true }).jpeg({ quality: 80 }).toBuffer();
    } catch {
      throw new BadRequestException('Not a valid image');
    }
    const key = `notifications/${randomUUID()}.jpg`;
    await this.storage.put(key, out, 'image/jpeg');
    return { url: this.storage.url(key) };
  }
}

@ApiTags('Admin')
@ApiBearerAuth()
@Roles(Role.ADMIN)
@Controller({ path: 'admin/notifications', version: '1' })
export class BroadcastController {
  constructor(private readonly broadcast: BroadcastService) {}

  /** How many people / phones the chosen audience has. */
  @Post('preview')
  preview(@Body() dto: AudienceDto) {
    return this.broadcast.preview(dto);
  }

  @Post('send')
  send(@CurrentUser() admin: AuthUser, @Body() dto: SendBroadcastDto) {
    return this.broadcast.send(admin, dto);
  }

  /** Push straight to one phone token (not saved anywhere): to check Firebase from the admin panel. */
  @Post('test-token')
  testToken(@Body() dto: TestTokenDto) {
    return this.broadcast.testToken(dto);
  }

  @Get()
  history(@Query() q: PaginationQuery) {
    return this.broadcast.list(q);
  }

  @Post('image')
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', properties: { image: { type: 'string', format: 'binary' } } } })
  @UseInterceptors(FileInterceptor('image', { limits: { fileSize: 8 * 1024 * 1024 } }))
  image(@UploadedFile() file?: Express.Multer.File) {
    return this.broadcast.uploadImage(file);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([User, AdminBroadcast])],
  controllers: [BroadcastController],
  providers: [BroadcastService],
})
export class BroadcastModule {}
