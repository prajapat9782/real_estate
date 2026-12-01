import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { readFileSync } from 'fs';
import { App, cert, initializeApp } from 'firebase-admin/app';
import { getMessaging, Messaging, type Message } from 'firebase-admin/messaging';
import { In, IsNull, Repository } from 'typeorm';
import { paginated } from '../common/pagination';
import { AppNotification } from './app-notification.entity';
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
  // We send to Firebase Installation IDs; uninstalled apps answer with this
  'messaging/installation-id-not-registered',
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
    @InjectRepository(AppNotification) private readonly inbox: Repository<AppNotification>,
  ) {}

  async list(userId: string, page: number, limit: number) {
    const [rows, total] = await this.inbox.findAndCount({
      where: { userId },
      order: { createdAt: 'DESC' },
      skip: (page - 1) * limit,
      take: limit,
    });
    const unread = await this.inbox.count({ where: { userId, readAt: IsNull() } });
    return {
      ...paginated(
        rows.map((n) => ({ id: n.id, type: n.type, title: n.title, body: n.body, data: n.data, read: !!n.readAt, createdAt: n.createdAt })),
        total,
        page,
        limit,
      ),
      unread,
    };
  }

  async markAllRead(userId: string) {
    await this.inbox.update({ userId, readAt: IsNull() }, { readAt: new Date() });
  }

  onModuleInit() {
    const path = this.config.get<string>('FIREBASE_SERVICE_ACCOUNT_PATH');
    if (!path) {
      this.logger.warn('FIREBASE_SERVICE_ACCOUNT_PATH not set: push notifications will only be logged');
      return;
    }
    const serviceAccount = JSON.parse(readFileSync(path, 'utf8'));
    const app: App = initializeApp({ credential: cert(serviceAccount) }, 'property-app');
    this.messaging = getMessaging(app);
    // HTTP/1.1: with HTTP/2, sends through some proxies never answer (seen in testing); 1.1 always does
    this.messaging.enableLegacyHttpTransport();
    this.logger.log(`Firebase messaging ready (project ${serviceAccount.project_id})`);
  }

  /** token = the device's Firebase Installation ID (FID) from FirebaseMessaging.onRegistered. */
  async registerDevice(userId: string, token: string, platform: DevicePlatform) {
    // A token belongs to one device; if another user logs in on it, move it to them.
    await this.tokens.upsert({ userId, token, platform }, { conflictPaths: ['token'] });
  }

  async removeDevice(userId: string, token: string) {
    await this.tokens.delete({ userId, token });
  }

  /** Saves to the in-app list, then pushes. Never throws: a failed push must not break the request that triggered it. */
  async sendToUser(userId: string, msg: PushMessage): Promise<void> {
    try {
      await this.inbox.save(
        this.inbox.create({ userId, type: msg.data?.type ?? 'info', title: msg.title.slice(0, 120), body: msg.body.slice(0, 400), data: msg.data ?? {} }),
      );
      const rows = await this.tokens.find({ where: { userId } });
      if (rows.length === 0) return;

      if (!this.messaging) {
        this.logger.log(`[DEV push → ${userId}] ${msg.title}: ${msg.body}`);
        return;
      }

      // Apps send a Firebase Installation ID (FID); some builds send an FCM registration token
      // ("…:APA91b…"). One message per device, so each is addressed the right way.
      const base = {
        notification: { title: msg.title, body: msg.body },
        data: msg.data,
        // Same channel the Android app creates (shows as "Updates" in phone settings)
        android: { priority: 'high' as const, notification: { channelId: 'propzy_updates', color: '#0F766E' } },
        apns: { payload: { aps: { sound: 'default' } } },
      };
      const isToken = (t: string) => t.includes(':APA91b') || t.length > 100;
      const messages: Message[] = rows.map((r) => (isToken(r.token) ? { ...base, token: r.token } : { ...base, fid: r.token }));
      const res = await this.messaging.sendEach(messages);

      const dead = res.responses
        .map((r, i) => (!r.success && INVALID_TOKEN_CODES.has(r.error?.code ?? '') ? rows[i].token : null))
        .filter((t): t is string => !!t);
      if (dead.length) await this.tokens.delete({ token: In(dead) });
    } catch (e) {
      this.logger.error(`Push to ${userId} failed: ${(e as Error).message}`);
    }
  }
}
