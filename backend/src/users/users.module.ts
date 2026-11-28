import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Injectable,
  Module,
  NotFoundException,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { InjectRepository, TypeOrmModule } from '@nestjs/typeorm';
import { IsEmail, IsIn, IsOptional, IsString, Length } from 'class-validator';
import { Repository } from 'typeorm';
import { type AuthUser, CurrentUser } from '../common/decorators';
import { Role, SELLER_ROLES } from '../common/enums';
import { User } from './user.entity';

export class UpdateProfileDto {
  @ApiPropertyOptional({ example: 'Rahul Sharma' })
  @IsOptional()
  @IsString()
  @Length(2, 100)
  name?: string;

  @ApiPropertyOptional({ example: 'rahul@example.com' })
  @IsOptional()
  @IsEmail()
  email?: string;
}

export class BecomeSellerDto {
  @ApiProperty({ enum: SELLER_ROLES })
  @IsIn(SELLER_ROLES)
  sellerType!: Role;
}

export function toProfile(u: User) {
  return {
    id: u.id,
    phone: u.phone,
    name: u.name,
    email: u.email,
    roles: u.roles,
    isSeller: u.roles.some((r) => SELLER_ROLES.includes(r)),
    isSellerVerified: u.isSellerVerified,
    createdAt: u.createdAt,
  };
}

@Injectable()
export class UsersService {
  constructor(@InjectRepository(User) private readonly users: Repository<User>) {}

  async get(id: string): Promise<User> {
    const u = await this.users.findOne({ where: { id } });
    if (!u) throw new NotFoundException('User not found');
    return u;
  }

  async update(id: string, dto: UpdateProfileDto) {
    const u = await this.get(id);
    if (dto.name !== undefined) u.name = dto.name.trim();
    if (dto.email !== undefined) u.email = dto.email.toLowerCase();
    return toProfile(await this.users.save(u));
  }

  async addSellerRole(id: string, role: Role) {
    if (!SELLER_ROLES.includes(role)) throw new BadRequestException('Invalid seller type');
    const u = await this.get(id);
    if (!u.roles.includes(role)) u.roles = [...u.roles, role];
    return toProfile(await this.users.save(u));
  }

  /** Required by Play Store / App Store: users must be able to delete their account. */
  async delete(id: string) {
    await this.users.delete({ id });
  }
}

@ApiTags('Users')
@ApiBearerAuth()
@Controller({ path: 'users/me', version: '1' })
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  async me(@CurrentUser() user: AuthUser) {
    return toProfile(await this.users.get(user.id));
  }

  @Patch()
  update(@CurrentUser() user: AuthUser, @Body() dto: UpdateProfileDto) {
    return this.users.update(user.id, dto);
  }

  /** Buyer becomes a seller (owner / broker / pg_owner / builder). One user can have many roles. */
  @Post('seller-role')
  addSellerRole(@CurrentUser() user: AuthUser, @Body() dto: BecomeSellerDto) {
    return this.users.addSellerRole(user.id, dto.sellerType);
  }

  @Delete()
  @HttpCode(204)
  async remove(@CurrentUser() user: AuthUser) {
    await this.users.delete(user.id);
  }
}

@Module({
  imports: [TypeOrmModule.forFeature([User])],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
