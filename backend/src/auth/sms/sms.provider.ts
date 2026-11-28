import { Injectable, Logger } from '@nestjs/common';

export const SMS_PROVIDER = Symbol('SMS_PROVIDER');

export interface SmsProvider {
  sendOtp(phone: string, code: string): Promise<void>;
}

/** Local development: prints the OTP in the server log instead of sending an SMS. */
@Injectable()
export class ConsoleSmsProvider implements SmsProvider {
  private readonly logger = new Logger('SMS');

  async sendOtp(phone: string, code: string): Promise<void> {
    this.logger.warn(`[DEV] OTP for ${phone}: ${code}`);
  }
}

/**
 * MSG91 OTP API. Enable on live server with SMS_PROVIDER=msg91 plus MSG91_AUTH_KEY and MSG91_TEMPLATE_ID.
 * The DLT-approved template must contain the ##OTP## variable.
 */
@Injectable()
export class Msg91SmsProvider implements SmsProvider {
  private readonly logger = new Logger('MSG91');

  constructor(
    private readonly authKey: string,
    private readonly templateId: string,
  ) {}

  async sendOtp(phone: string, code: string): Promise<void> {
    const mobile = phone.replace('+', '');
    const res = await fetch('https://control.msg91.com/api/v5/otp?' +
      new URLSearchParams({ template_id: this.templateId, mobile, otp: code }), {
      method: 'POST',
      headers: { authkey: this.authKey, 'Content-Type': 'application/json' },
    });
    if (!res.ok) {
      this.logger.error(`MSG91 failed: ${res.status} ${await res.text()}`);
      throw new Error('Could not send OTP');
    }
  }
}
