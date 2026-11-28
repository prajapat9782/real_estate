import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../users/user.entity';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtStrategy } from './jwt.strategy';
import { OtpRequest } from './otp-request.entity';
import { RefreshToken } from './refresh-token.entity';
import { ConsoleSmsProvider, Msg91SmsProvider, SMS_PROVIDER } from './sms/sms.provider';

@Module({
  imports: [
    PassportModule,
    TypeOrmModule.forFeature([User, OtpRequest, RefreshToken]),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_ACCESS_SECRET'),
        signOptions: { expiresIn: config.getOrThrow<string>('JWT_ACCESS_TTL') as `${number}m` },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    JwtStrategy,
    {
      provide: SMS_PROVIDER,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        config.get('SMS_PROVIDER') === 'msg91'
          ? new Msg91SmsProvider(
              config.getOrThrow<string>('MSG91_AUTH_KEY'),
              config.getOrThrow<string>('MSG91_TEMPLATE_ID'),
            )
          : new ConsoleSmsProvider(),
    },
  ],
  exports: [AuthService],
})
export class AuthModule {}
