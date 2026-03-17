import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe, Logger } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { GlobalExceptionFilter } from './filters/global-exception.filter';
import { ConfigService } from '@nestjs/config';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  app.useGlobalFilters(new GlobalExceptionFilter());

  const frontendUrl = config.get('FRONTEND_URL');
  const isProduction = config.get('NODE_ENV') === 'production';

  app.enableCors({
    origin: isProduction
      ? frontendUrl
      : ['http://localhost:5173', 'http://localhost:3000'],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
  });

  app.useWebSocketAdapter(new IoAdapter(app));

  const port = config.get('PORT') || 3000;
  await app.listen(port);
  logger.log(`🚀 Wish Backend running on http://localhost:${port}`);
  logger.log(`Environment: ${isProduction ? 'production' : 'development'}`);
}
bootstrap();
