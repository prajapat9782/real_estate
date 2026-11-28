import { ValidationPipe, VersioningType } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { resolve } from 'path';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const config = app.get(ConfigService);

  // Behind nginx / a load balancer on the live server, so req.ip is the real client IP
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // All routes: /api/v1/...
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });

  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );

  app.enableCors({
    origin: config.getOrThrow<string>('CORS_ORIGINS').split(',').map((s) => s.trim()),
    credentials: true,
  });

  if (config.get('STORAGE_DRIVER') === 'local') {
    app.useStaticAssets(resolve(config.getOrThrow<string>('UPLOAD_DIR')), {
      prefix: '/uploads',
      maxAge: '30d',
      immutable: true,
    });
  }

  if (config.get('NODE_ENV') !== 'production') {
    const doc = SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .setTitle('Property App API')
        .setDescription('Buyer, seller and admin APIs. Login: /auth/otp/request → /auth/otp/verify')
        .setVersion('1.0')
        .addBearerAuth()
        .build(),
    );
    SwaggerModule.setup('docs', app, doc, { jsonDocumentUrl: 'docs/openapi.json' });
  }

  const port = config.getOrThrow<number>('PORT');
  await app.listen(port, '0.0.0.0');
  console.log(`API ready on http://localhost:${port}/api/v1  |  Swagger: http://localhost:${port}/docs`);
}
void bootstrap();
