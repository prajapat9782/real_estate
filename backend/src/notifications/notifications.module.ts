import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DeviceToken } from './device-token.entity';
import { InboxController, NotificationsController } from './notifications.controller';
import { AppNotification } from './app-notification.entity';
import { NotificationsService } from './notifications.service';

@Global()
@Module({
  imports: [TypeOrmModule.forFeature([DeviceToken, AppNotification])],
  controllers: [NotificationsController, InboxController],
  providers: [NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
