import { Controller, Get, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ApiTags } from '@nestjs/swagger';
import { ScheduleModule } from '@nestjs/schedule';
import { AdminModule } from './admin/admin.module';
import { BroadcastModule } from './admin/broadcast.module';
import { AuthModule } from './auth/auth.module';
import { Public } from './common/decorators';
import { JwtAuthGuard, RolesGuard } from './common/guards';
import { validateEnv } from './config/env.validation';
import { buildTypeOrmOptions } from './database/typeorm.options';
import { DemandModule } from './demand/demand.module';
import { EnquiriesModule } from './enquiries/enquiries.module';
import { MetaModule } from './meta/meta.module';
import { NotificationsModule } from './notifications/notifications.module';
import { PropertiesModule } from './properties/properties.module';
import { SavedModule } from './saved/saved.module';
import { StorageModule } from './storage/storage.module';
import { UsersModule } from './users/users.module';

@ApiTags('Health')
@Public()
@Controller({ path: 'health', version: '1' })
class HealthController {
  @Get()
  health() {
    return { ok: true, time: new Date().toISOString() };
  }
}

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv, cache: true }),
    TypeOrmModule.forRootAsync({
      useFactory: () => ({ ...buildTypeOrmOptions(process.env), autoLoadEntities: true }),
    }),
    ScheduleModule.forRoot(),
    ThrottlerModule.forRoot([{ name: 'default', ttl: 60_000, limit: 120 }]),
    StorageModule,
    NotificationsModule,
    AuthModule,
    UsersModule,
    MetaModule,
    PropertiesModule,
    SavedModule,
    EnquiriesModule,
    AdminModule,
    DemandModule,
    BroadcastModule,
  ],
  controllers: [HealthController],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}

