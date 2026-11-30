import { plainToInstance, Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MinLength,
  validateSync,
} from 'class-validator';

const toBool = ({ value }: { value: unknown }) =>
  value === true || value === 'true' || value === '1';

/** All environment variables the backend reads. Server refuses to start if these are invalid. */
export class EnvVars {
  @IsIn(['development', 'test', 'production'])
  NODE_ENV: string = 'development';

  @Transform(({ value }) => Number(value))
  @IsInt()
  PORT: number = 3000;

  /** Comma separated list of allowed web origins */
  @IsString()
  CORS_ORIGINS: string = 'http://localhost:3001';

  @IsString() DB_HOST: string = 'localhost';
  @Transform(({ value }) => Number(value)) @IsInt() DB_PORT: number = 5432;
  @IsString() DB_USER: string = 'postgres';
  @IsString() DB_PASSWORD: string = 'postgres';
  @IsString() DB_NAME: string = 'property_app';

  @IsString() @MinLength(32) JWT_ACCESS_SECRET!: string;
  @IsString() JWT_ACCESS_TTL: string = '15m';
  @Transform(({ value }) => Number(value)) @IsInt() REFRESH_TOKEN_TTL_DAYS: number = 30;

  /** Local only: skip SMS and accept OTP_BYPASS_CODE. Refused in production. */
  @Transform(toBool) @IsBoolean() OTP_BYPASS: boolean = false;
  @IsString() OTP_BYPASS_CODE: string = '123456';
  @Transform(({ value }) => Number(value)) @IsInt() OTP_TTL_SECONDS: number = 300;
  @Transform(({ value }) => Number(value)) @IsInt() OTP_MAX_ATTEMPTS: number = 5;
  @Transform(({ value }) => Number(value)) @IsInt() OTP_RESEND_SECONDS: number = 60;

  @IsIn(['console', 'msg91']) SMS_PROVIDER: string = 'console';
  @IsOptional() @IsString() MSG91_AUTH_KEY?: string;
  @IsOptional() @IsString() MSG91_TEMPLATE_ID?: string;

  @IsIn(['local', 's3']) STORAGE_DRIVER: string = 'local';
  @IsString() UPLOAD_DIR: string = './uploads';
  /** Only the base address. DB stores keys like "properties/<id>/<file>.webp" */
  @IsString() STORAGE_PUBLIC_BASE_URL: string = 'http://localhost:3000/uploads';
  @IsOptional() @IsString() S3_BUCKET?: string;
  @IsOptional() @IsString() S3_REGION?: string;
  @IsOptional() @IsString() S3_ENDPOINT?: string;
  @IsOptional() @IsString() S3_ACCESS_KEY_ID?: string;
  @IsOptional() @IsString() S3_SECRET_ACCESS_KEY?: string;

  /** Path to Firebase service account JSON. Empty = push notifications only logged. */
  @IsOptional() @IsString() FIREBASE_SERVICE_ACCOUNT_PATH?: string;

  @IsString() SUPPORT_PHONE: string = '+910000000000';
  @IsString() SUPPORT_WHATSAPP: string = '910000000000';

  /** Daily 10:00 IST "people are looking in your area" messages to sellers. on | off */
  @IsOptional() @IsIn(['on', 'off']) DEMAND_ALERTS: 'on' | 'off' = 'on';
  /** Least number of people looking before sellers are told. */
  @IsOptional() @Transform(({ value }) => Number(value)) @IsInt() DEMAND_MIN_PEOPLE: number = 3;

  /** Used by the seed script to create the first admin. */
  @IsOptional() @IsString() ADMIN_PHONE?: string;
}

export function validateEnv(config: Record<string, unknown>): EnvVars {
  const env = plainToInstance(EnvVars, config, {
    enableImplicitConversion: false,
    exposeDefaultValues: true,
  });
  const errors = validateSync(env, { skipMissingProperties: false });
  if (errors.length) {
    throw new Error(
      'Invalid environment:\n' +
        errors.map((e) => ` - ${e.property}: ${Object.values(e.constraints ?? {}).join(', ')}`).join('\n'),
    );
  }
  if (env.NODE_ENV === 'production' && env.OTP_BYPASS) {
    throw new Error('OTP_BYPASS must be false in production');
  }
  if (env.NODE_ENV === 'production' && env.SMS_PROVIDER === 'console') {
    throw new Error('SMS_PROVIDER=console is not allowed in production');
  }
  if (env.STORAGE_DRIVER === 's3' && (!env.S3_BUCKET || !env.S3_REGION)) {
    throw new Error('S3_BUCKET and S3_REGION are required when STORAGE_DRIVER=s3');
  }
  return env;
}
