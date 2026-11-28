import {
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomBytes, randomInt, timingSafeEqual } from 'crypto';
import { IsNull, MoreThan, Repository } from 'typeorm';
import { normalizeIndianPhone } from '../common/phone';
import { User } from '../users/user.entity';
import { OtpRequest } from './otp-request.entity';
import { RefreshToken } from './refresh-token.entity';
import { SMS_PROVIDER, type SmsProvider } from './sms/sms.provider';
import { RequestOtpResponse, TokenPairResponse } from './dto';

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

function ttlToSeconds(ttl: string): number {
  const m = /^(\d+)([smhd]?)$/.exec(ttl.trim());
  if (!m) return 900;
  const n = Number(m[1]);
  return n * ({ '': 1, s: 1, m: 60, h: 3600, d: 86400 } as const)[m[2] as '' | 's' | 'm' | 'h' | 'd'];
}

@Injectable()
export class AuthService {
  private readonly bypass: boolean;
  private readonly bypassCode: string;
  private readonly otpTtl: number;
  private readonly otpMaxAttempts: number;
  private readonly otpResend: number;
  private readonly otpSecret: string;
  private readonly accessTtlSeconds: number;
  private readonly refreshTtlDays: number;

  constructor(
    config: ConfigService,
    private readonly jwt: JwtService,
    @Inject(SMS_PROVIDER) private readonly sms: SmsProvider,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(OtpRequest) private readonly otps: Repository<OtpRequest>,
    @InjectRepository(RefreshToken) private readonly refreshTokens: Repository<RefreshToken>,
  ) {
    this.bypass = config.getOrThrow<boolean>('OTP_BYPASS');
    this.bypassCode = config.getOrThrow<string>('OTP_BYPASS_CODE');
    this.otpTtl = config.getOrThrow<number>('OTP_TTL_SECONDS');
    this.otpMaxAttempts = config.getOrThrow<number>('OTP_MAX_ATTEMPTS');
    this.otpResend = config.getOrThrow<number>('OTP_RESEND_SECONDS');
    this.otpSecret = config.getOrThrow<string>('JWT_ACCESS_SECRET');
    this.accessTtlSeconds = ttlToSeconds(config.getOrThrow<string>('JWT_ACCESS_TTL'));
    this.refreshTtlDays = config.getOrThrow<number>('REFRESH_TOKEN_TTL_DAYS');
  }

  private hashOtp(phone: string, code: string) {
    return sha256(`${phone}:${code}:${this.otpSecret}`);
  }

  async requestOtp(rawPhone: string): Promise<RequestOtpResponse> {
    const phone = normalizeIndianPhone(rawPhone);

    const recent = await this.otps.findOne({
      where: { phone, createdAt: MoreThan(new Date(Date.now() - this.otpResend * 1000)) },
      order: { createdAt: 'DESC' },
    });
    if (recent) {
      throw new HttpException(
        `Please wait ${this.otpResend} seconds before requesting a new OTP`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const code = this.bypass ? this.bypassCode : String(randomInt(0, 1_000_000)).padStart(6, '0');
    await this.otps.save(
      this.otps.create({
        phone,
        codeHash: this.hashOtp(phone, code),
        expiresAt: new Date(Date.now() + this.otpTtl * 1000),
      }),
    );

    if (!this.bypass) await this.sms.sendOtp(phone, code);

    return {
      message: 'OTP sent',
      expiresInSeconds: this.otpTtl,
      resendAfterSeconds: this.otpResend,
      ...(this.bypass ? { devBypass: true } : {}),
    };
  }

  async verifyOtp(rawPhone: string, code: string, userAgent?: string): Promise<TokenPairResponse> {
    const phone = normalizeIndianPhone(rawPhone);
    const otp = await this.otps.findOne({
      where: { phone, consumedAt: IsNull(), expiresAt: MoreThan(new Date()) },
      order: { createdAt: 'DESC' },
    });
    if (!otp) throw new UnauthorizedException('OTP expired. Please request a new one');
    if (otp.attempts >= this.otpMaxAttempts) {
      throw new UnauthorizedException('Too many wrong attempts. Please request a new OTP');
    }

    const expected = Buffer.from(otp.codeHash, 'hex');
    const given = Buffer.from(this.hashOtp(phone, code), 'hex');
    if (!timingSafeEqual(expected, given)) {
      await this.otps.increment({ id: otp.id }, 'attempts', 1);
      throw new UnauthorizedException('Wrong OTP');
    }
    await this.otps.update({ id: otp.id }, { consumedAt: new Date() });

    let user = await this.users.findOne({ where: { phone } });
    if (!user) {
      user = this.users.create({ phone });
    }
    if (user.isBlocked) throw new ForbiddenException('Your account is blocked. Contact support');
    user.phoneVerifiedAt ??= new Date();
    user.lastLoginAt = new Date();
    user = await this.users.save(user);

    return this.issueTokens(user, userAgent);
  }

  async refresh(token: string, userAgent?: string): Promise<TokenPairResponse> {
    const [id, secret] = token.split('.');
    if (!id || !secret || !/^[0-9a-f-]{36}$/.test(id)) throw new UnauthorizedException('Invalid refresh token');

    const row = await this.refreshTokens.findOne({ where: { id }, relations: { user: true } });
    if (!row || row.tokenHash !== sha256(secret)) throw new UnauthorizedException('Invalid refresh token');

    if (row.revokedAt) {
      // Old token reused: someone may have stolen it. Log the user out everywhere.
      await this.revokeAll(row.userId);
      throw new UnauthorizedException('Session expired. Please login again');
    }
    if (row.expiresAt < new Date()) throw new UnauthorizedException('Session expired. Please login again');
    if (!row.user || row.user.isBlocked) throw new ForbiddenException('Account not available');

    await this.refreshTokens.update({ id: row.id }, { revokedAt: new Date() });
    return this.issueTokens(row.user, userAgent);
  }

  async logout(token: string): Promise<void> {
    const [id, secret] = token.split('.');
    if (!id || !secret || !/^[0-9a-f-]{36}$/.test(id)) return;
    const row = await this.refreshTokens.findOne({ where: { id } });
    if (row && row.tokenHash === sha256(secret) && !row.revokedAt) {
      await this.refreshTokens.update({ id }, { revokedAt: new Date() });
    }
  }

  async revokeAll(userId: string): Promise<void> {
    await this.refreshTokens.update({ userId, revokedAt: IsNull() }, { revokedAt: new Date() });
  }

  private async issueTokens(user: User, userAgent?: string): Promise<TokenPairResponse> {
    const accessToken = await this.jwt.signAsync({ sub: user.id, phone: user.phone, roles: user.roles });

    const secret = randomBytes(32).toString('hex');
    const row = await this.refreshTokens.save(
      this.refreshTokens.create({
        userId: user.id,
        tokenHash: sha256(secret),
        expiresAt: new Date(Date.now() + this.refreshTtlDays * 86400_000),
        userAgent: userAgent?.slice(0, 255) ?? null,
      }),
    );

    return { accessToken, refreshToken: `${row.id}.${secret}`, expiresIn: this.accessTtlSeconds };
  }
}
