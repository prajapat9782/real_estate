import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { readFileSync } from 'fs';
import { App, cert, initializeApp } from 'firebase-admin/app';
import { getMessaging, Messaging } from 'firebase-admin/messaging';
import { In, Repository } from 'typeorm';
import { DevicePlatform } from '../common/enums';
import { DeviceToken } from './device-token.entity';

export interface PushMessage {
  title: string;
  body: string;
  /** All values must be strings (FCM rule). e.g. { type: 'listing_approved', propertyId: '...' } */
  data?: Record<string, string>;
}

const INVALID_TOKEN_CODES = new Set([
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
  'messaging/invalid-argument',
]);

@Injectable()
export class NotificationsService implements OnModuleInit {
  private readonly logger = new Logger(NotificationsService.name);
  private messaging: Messaging | null = null;

  constructor(
    private readonly config: ConfigService,
    @InjectRepository(DeviceToken) private readonly tokens: Repository<DeviceToken>,
  ) {}

  onModuleInit() {
    const path = this.config.get<string>('FIREBASE_SERVICE_ACCOUNT_PATH');
    if (!path) {
      this.logger.warn('FIREBASE_SERVICE_ACCOUNT_PATH not set: push notifications will only be logged');
      return;
    }
    const serviceAccount = JSON.parse(readFileSync(path, 'utf8'));
    const app: App = initializeApp({ credential: cert(serviceAccount) }, 'property-app');
    this.messaging = getMessaging(app);
    this.logger.log('Firebase messaging ready');
  }

  /** token = the device's Firebase Installation ID (FID) from FirebaseMessaging.onRegistered. */
  async registerDevice(userId: string, token: string, platform: DevicePlatform) {
    // A token belongs to one device; if another user logs in on it, move it to them.
    await this.tokens.upsert({ userId, token, platform }, { conflictPaths: ['token'] });
  }

  async removeDevice(userId: string, token: string) {
    await this.tokens.delete({ userId, token });
  }

  /** Never throws: a failed push must not break the request that triggered it. */
  async sendToUser(userId: string, msg: PushMessage): Promise<void> {
    try {
      const rows = await this.tokens.find({ where: { userId } });
      if (rows.length === 0) return;

      if (!this.messaging) {
        this.logger.log(`[DEV push → ${userId}] ${msg.title}: ${msg.body}`);
        return;
      }

      const res = await this.messaging.sendEachForMulticast({
        fids: rows.map((r) => r.token),
        notification: { title: msg.title, body: msg.body },
        data: msg.data,
      });

      const dead = res.responses
        .map((r, i) => (!r.success && INVALID_TOKEN_CODES.has(r.error?.code ?? '') ? rows[i].token : null))
        .filter((t): t is string => !!t);
      if (dead.length) await this.tokens.delete({ token: In(dead) });
    } catch (e) {
      this.logger.error(`Push to ${userId} failed: ${(e as Error).message}`);
    }
  }
}
