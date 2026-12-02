import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const config = app.get(ConfigService);
  const isProduction = config.get<string>('nodeEnv') === 'production';

  // Behind one proxy hop (Azure Container Apps ingress / Nginx): use the
  // client's real IP from X-Forwarded-For for rate limiting and login history.
  app.set('trust proxy', 1);
  app.use(helmet());
  app.enableShutdownHooks();

  app.use(cookieParser());
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.useGlobalFilters(new HttpExceptionFilter());

  // Every consumer (Nginx's /api/ proxy, NEXT_PUBLIC_API_URL,
  // API_INTERNAL_URL, and the `servers` block in docs/api/openapi.yaml)
  // assumes routes live under /api — this is what actually makes that true.
  app.setGlobalPrefix('api');

  app.enableCors({
    origin: config.get<string>('frontendUrl'),
    credentials: true,
  });

  // API explorer is for development only — it maps every endpoint, so it
  // isn't published in production.
  if (!isProduction) {
    const swaggerConfig = new DocumentBuilder()
      .setTitle('ChurchOS API')
      .setDescription('See /docs/api/openapi.yaml in the repo for the reviewed source of truth')
      .setVersion('1.0.0')
      .addBearerAuth()
      .build();
    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('docs', app, document);
  }

  const port = config.get<number>('port') ?? 3003;
  await app.listen(port);
}

bootstrap();
