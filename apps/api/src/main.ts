import './cargar-env'; // primero: deja listo process.env
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Logger } from 'nestjs-pino';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { AppModule } from './app.module';
import { env } from './platform/config/env';
import { origenesPermitidos } from './platform/config/origenes';

async function bootstrap() {
  const config = env(); // falla rápido si la configuración es inválida (14.4)

  // rawBody: necesario para verificar firmas HMAC de dispositivos sobre el cuerpo exacto recibido.
  const app = await NestFactory.create(AppModule, { rawBody: true, bufferLogs: true });
  app.useLogger(app.get(Logger));
  app.use(helmet());
  app.use(cookieParser());
  app.enableCors({ origin: origenesPermitidos(config.WEB_ORIGIN), credentials: true });
  app.enableShutdownHooks();

  if (config.NODE_ENV !== 'evaluation' && config.NODE_ENV !== 'production') {
    const doc = new DocumentBuilder()
      .setTitle('AquaDam Control API')
      .setDescription('Contrato de servicios compartido por la web y la app móvil (14.4 / 14.5)')
      .setVersion(config.APP_VERSION)
      .addBearerAuth()
      .build();
    SwaggerModule.setup('docs', app, SwaggerModule.createDocument(app, doc));
  }

  await app.listen(config.API_PORT);
}

bootstrap();
