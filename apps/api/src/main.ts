import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';

function isPrivateAddress(addr: string): boolean {
  const ip = addr.replace(/^::ffff:/, '');
  return (
    ip === '::1' ||
    /^(10|127)\./.test(ip) ||
    /^192\.168\./.test(ip) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(ip) ||
    /^169\.254\./.test(ip) ||
    /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(ip) ||
    /^f[cd][0-9a-f]{2}:/i.test(ip)
  );
}

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const config = app.get(ConfigService);
  const isProduction = config.get<string>('nodeEnv') === 'production';

  // Browser requests arrive as: visitor -> website's Azure ingress -> the
  // website's /api proxy -> API's Azure ingress -> here. Trust the two hops
  // nearest us (API ingress, website proxy) plus any private-network hop,
  // so req.ip is the visitor's own address for rate limiting and login
  // history instead of the website's address shared by everyone.
  app.set('trust proxy', (addr: string, hop: number) => hop < 2 || isPrivateAddress(addr));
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
