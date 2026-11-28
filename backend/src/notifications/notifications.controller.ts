import { Body, Controller, Delete, Get, HttpCode, Post, Query } from '@nestjs/common';
import { PaginationQuery } from '../common/pagination';
import { ApiBearerAuth, ApiProperty, ApiTags } from '@nestjs/swagger';
import { IsEnum, IsString, MaxLength } from 'class-validator';
import { type AuthUser, CurrentUser } from '../common/decorators';
import { DevicePlatform } from '../common/enums';
import { NotificationsService } from './notifications.service';

class RegisterDeviceDto {
  @ApiProperty({ description: 'Firebase Installation ID (FID) from FirebaseMessaging.onRegistered' })
  @IsString()
  @MaxLength(500)
  token!: string;

  @ApiProperty({ enum: DevicePlatform })
  @IsEnum(DevicePlatform)
  platform!: DevicePlatform;
}

class RemoveDeviceDto {
  @ApiProperty()
  @IsString()
  token!: string;
}

@ApiTags('Notifications')
@ApiBearerAuth()
@Controller({ path: 'notifications/devices', version: '1' })
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Post()
  @HttpCode(204)
  async register(@CurrentUser() user: AuthUser, @Body() dto: RegisterDeviceDto) {
    await this.notifications.registerDevice(user.id, dto.token, dto.platform);
  }

  /** Call on logout so the device stops getting this user's notifications. */
  @Delete()
  @HttpCode(204)
  async remove(@CurrentUser() user: AuthUser, @Body() dto: RemoveDeviceDto) {
    await this.notifications.removeDevice(user.id, dto.token);
  }
}

@ApiTags('Notifications')
@ApiBearerAuth()
@Controller({ path: 'notifications', version: '1' })
export class InboxController {
  constructor(private readonly notifications: NotificationsService) {}

  /** In-app notification list, newest first, with the unread count. */
  @Get()
  list(@CurrentUser() user: AuthUser, @Query() q: PaginationQuery) {
    return this.notifications.list(user.id, q.page, q.limit);
  }

  @Post('read-all')
  @HttpCode(204)
  async readAll(@CurrentUser() user: AuthUser) {
    await this.notifications.markAllRead(user.id);
  }
}
