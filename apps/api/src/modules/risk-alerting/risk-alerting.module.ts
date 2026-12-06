import { Module } from '@nestjs/common';
import { AUDIT_TRAIL, CLOCK, EVENT_BUS, ID_GENERATOR, UNIT_OF_WORK } from '../../shared-kernel/application/ports';
import { PrismaService } from '../../platform/persistence/prisma.service';
import { env } from '../../platform/config/env';
import { CONSULTAR_ESTADO_EVACUACION, CONSULTAR_ZONAS, GESTION_ALERTAS } from './application/ports/in';
import { AlertasService } from './application/alertas.service';
import {
  ExpoPushNotifier,
  FakePushNotifier,
  PostgisSuscriptores,
  PrismaAlertaRepository,
  PrismaZonaRepository,
} from './infrastructure/out/adapters';
import { AlertasController, ZonasPublicasController } from './infrastructure/in/alertas.controller';

const SERVICIO = Symbol('AlertasService');

@Module({
  controllers: [AlertasController, ZonasPublicasController],
  providers: [
    {
      provide: SERVICIO,
      inject: [PrismaService, UNIT_OF_WORK, AUDIT_TRAIL, EVENT_BUS, CLOCK, ID_GENERATOR],
      useFactory: (prisma, uow, audit, bus, clock, ids) =>
        new AlertasService({
          zonas: new PrismaZonaRepository(prisma),
          alertas: new PrismaAlertaRepository(prisma),
          suscriptores: new PostgisSuscriptores(prisma),
          push: env().PUSH_PROVIDER === 'expo' ? new ExpoPushNotifier(env().EXPO_ACCESS_TOKEN) : new FakePushNotifier(),
          uow,
          audit,
          bus,
          clock,
          ids,
        }),
    },
    { provide: GESTION_ALERTAS, useExisting: SERVICIO },
    { provide: CONSULTAR_ESTADO_EVACUACION, useExisting: SERVICIO },
    { provide: CONSULTAR_ZONAS, useExisting: SERVICIO },
  ],
  exports: [CONSULTAR_ESTADO_EVACUACION, CONSULTAR_ZONAS],
})
export class RiskAlertingModule {}
