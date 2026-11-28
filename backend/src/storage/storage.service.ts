import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { mkdir, rm, writeFile } from 'fs/promises';
import { dirname, resolve, sep } from 'path';

/** A place to put files. Keys look like "properties/<id>/<uuid>.webp" and never contain the host. */
export interface StorageDriver {
  put(key: string, body: Buffer, contentType: string): Promise<void>;
  delete(key: string): Promise<void>;
}

class LocalDriver implements StorageDriver {
  constructor(private readonly root: string) {}

  private pathFor(key: string): string {
    const full = resolve(this.root, key);
    if (!full.startsWith(resolve(this.root) + sep)) throw new Error('Invalid storage key');
    return full;
  }

  async put(key: string, body: Buffer): Promise<void> {
    const full = this.pathFor(key);
    await mkdir(dirname(full), { recursive: true });
    await writeFile(full, body);
  }

  async delete(key: string): Promise<void> {
    await rm(this.pathFor(key), { force: true });
  }
}

class S3Driver implements StorageDriver {
  private readonly client: S3Client;

  constructor(private readonly bucket: string, config: ConfigService) {
    const accessKeyId = config.get<string>('S3_ACCESS_KEY_ID');
    const secretAccessKey = config.get<string>('S3_SECRET_ACCESS_KEY');
    this.client = new S3Client({
      region: config.getOrThrow<string>('S3_REGION'),
      endpoint: config.get<string>('S3_ENDPOINT') || undefined,
      credentials: accessKeyId && secretAccessKey ? { accessKeyId, secretAccessKey } : undefined,
    });
  }

  async put(key: string, body: Buffer, contentType: string): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
        CacheControl: 'public, max-age=31536000, immutable',
      }),
    );
  }

  async delete(key: string): Promise<void> {
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }
}

/**
 * STORAGE_DRIVER=local → files in UPLOAD_DIR, served at /uploads
 * STORAGE_DRIVER=s3    → any S3 compatible bucket (AWS S3, Cloudflare R2, DigitalOcean Spaces)
 * Switching only needs .env changes + copying the files; DB rows keep the same keys.
 */
@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly driver: StorageDriver;
  private readonly publicBase: string;

  constructor(config: ConfigService) {
    const kind = config.getOrThrow<string>('STORAGE_DRIVER');
    this.driver =
      kind === 's3'
        ? new S3Driver(config.getOrThrow<string>('S3_BUCKET'), config)
        : new LocalDriver(config.getOrThrow<string>('UPLOAD_DIR'));
    this.publicBase = config.getOrThrow<string>('STORAGE_PUBLIC_BASE_URL').replace(/\/+$/, '');
    this.logger.log(`Storage driver: ${kind}`);
  }

  put(key: string, body: Buffer, contentType: string) {
    return this.driver.put(key, body, contentType);
  }

  async delete(key: string) {
    try {
      await this.driver.delete(key);
    } catch (e) {
      this.logger.warn(`Could not delete ${key}: ${(e as Error).message}`);
    }
  }

  url(key: string): string {
    return `${this.publicBase}/${key}`;
  }
}
