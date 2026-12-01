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
  /** Public https image shown in the notification (Android; iOS needs a service extension). */
  imageUrl?: string;
  /** high = wake the phone now (default); normal = can wait to save battery */
  priority?: 'high' | 'normal';
}

export interface BulkResult {
  users: number;
  devices: number;
  sent: number;
  failed: number;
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
    this.logger.log(`Device saved for push: user ${userId} (${platform}, ${token.slice(0, 12)}…)`);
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

      await this.pushTo(rows, msg);
    } catch (e) {
      this.logger.error(`Push to ${userId} failed: ${(e as Error).message}`);
    }
  }

  /** Builds one FCM message per device and sends in batches of 500. Removes devices of uninstalled apps. */
  private async pushTo(rows: DeviceToken[], msg: PushMessage): Promise<{ sent: number; failed: number }> {
    if (!this.messaging || rows.length === 0) return { sent: 0, failed: 0 };
    const high = (msg.priority ?? 'high') === 'high';
    const base = {
      notification: { title: msg.title, body: msg.body, ...(msg.imageUrl ? { imageUrl: msg.imageUrl } : {}) },
      data: { ...(msg.data ?? {}), ...(msg.imageUrl ? { imageUrl: msg.imageUrl } : {}) },
      // Same channel the Android app creates (shows as "Updates" in phone settings)
      android: {
        priority: high ? ('high' as const) : ('normal' as const),
        notification: { channelId: 'propzy_updates', color: '#0F766E', ...(msg.imageUrl ? { imageUrl: msg.imageUrl } : {}) },
      },
      apns: {
        headers: { 'apns-priority': high ? '10' : '5' },
        payload: { aps: { sound: 'default', ...(msg.imageUrl ? { 'mutable-content': 1 } : {}) } },
        ...(msg.imageUrl ? { fcmOptions: { imageUrl: msg.imageUrl } } : {}),
      },
    };
    // Apps send a Firebase Installation ID (FID); some builds send an FCM registration token
    // ("…:APA91b…"). One message per device, so each is addressed the right way.
    const isToken = (t: string) => t.includes(':APA91b') || t.length > 100;
    let sent = 0;
    let failed = 0;
    for (let i = 0; i < rows.length; i += 500) {
      const batch = rows.slice(i, i + 500);
      const messages: Message[] = batch.map((r) => (isToken(r.token) ? { ...base, token: r.token } : { ...base, fid: r.token }));
      const res = await this.messaging.sendEach(messages);
      sent += res.successCount;
      failed += res.failureCount;
      const dead = res.responses
        .map((r, k) => (!r.success && INVALID_TOKEN_CODES.has(r.error?.code ?? '') ? batch[k].token : null))
        .filter((t): t is string => !!t);
      if (dead.length) await this.tokens.delete({ token: In(dead) });
    }
    return { sent, failed };
  }

  /** Admin broadcasts: saves to every user's inbox and pushes to all their devices. */
  async sendBulk(userIds: string[], msg: PushMessage): Promise<BulkResult> {
    const ids = [...new Set(userIds)];
    for (let i = 0; i < ids.length; i += 1000) {
      await this.inbox.insert(
        ids.slice(i, i + 1000).map((userId) => ({
          userId,
          type: msg.data?.type ?? 'broadcast',
          title: msg.title.slice(0, 120),
          body: msg.body.slice(0, 400),
          data: { ...(msg.data ?? {}), ...(msg.imageUrl ? { imageUrl: msg.imageUrl } : {}) },
        })),
      );
    }
    const rows: DeviceToken[] = [];
    for (let i = 0; i < ids.length; i += 1000) rows.push(...(await this.tokens.find({ where: { userId: In(ids.slice(i, i + 1000)) } })));
    if (!this.messaging) {
      this.logger.log(`[DEV push → ${ids.length} users, ${rows.length} devices] ${msg.title}: ${msg.body}`);
      return { users: ids.length, devices: rows.length, sent: 0, failed: 0 };
    }
    const { sent, failed } = await this.pushTo(rows, msg);
    return { users: ids.length, devices: rows.length, sent, failed };
  }

  /** How many devices these users have (for the admin preview). */
  async deviceCount(userIds: string[]) {
    let n = 0;
    for (let i = 0; i < userIds.length; i += 1000) n += await this.tokens.count({ where: { userId: In(userIds.slice(i, i + 1000)) } });
    return n;
  }
}
