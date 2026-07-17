import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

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

  const swaggerConfig = new DocumentBuilder()
    .setTitle('ChurchOS API')
    .setDescription('See /docs/api/openapi.yaml in the repo for the reviewed source of truth')
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('docs', app, document);

  const port = config.get<number>('port') ?? 3003;
  await app.listen(port);
}

bootstrap();
