import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { CLOCK, EVENT_BUS, ID_GENERATOR, UNIT_OF_WORK } from '../shared-kernel/application/ports';
import { env } from './config/env';
import { PrismaService } from './persistence/prisma.service';
import { PrismaUnitOfWork } from './persistence/prisma-unit-of-work';
import { CryptoIdGenerator, SystemClock } from './clock/system-adapters';
import { InMemoryEventBus } from './events/in-memory-event-bus';
import { RealtimeGateway } from './realtime/realtime.gateway';
import { HealthController } from './health/health.controller';
import { SensorSignatureGuard, ActuatorSignatureGuard } from './security/device-signature.guard';

/**
 * Infraestructura transversal: provee los adaptadores de los puertos del shared-kernel.
 * Es @Global para que cada módulo de negocio pueda inyectar CLOCK, UNIT_OF_WORK, etc.
 */
@Global()
@Module({
  imports: [
    JwtModule.registerAsync({
      global: true,
      useFactory: () => ({
        secret: env().JWT_ACCESS_SECRET,
        signOptions: { expiresIn: env().JWT_ACCESS_TTL_SECONDS, issuer: 'aquadam-api', audience: 'aquadam' },
        verifyOptions: { issuer: 'aquadam-api', audience: 'aquadam' },
      }),
    }),
  ],
  controllers: [HealthController],
  providers: [
    PrismaService,
    InMemoryEventBus,
    RealtimeGateway,
    SensorSignatureGuard,
    ActuatorSignatureGuard,
    { provide: CLOCK, useClass: SystemClock },
    { provide: ID_GENERATOR, useClass: CryptoIdGenerator },
    { provide: UNIT_OF_WORK, useFactory: (p: PrismaService) => new PrismaUnitOfWork(p), inject: [PrismaService] },
    { provide: EVENT_BUS, useExisting: InMemoryEventBus },
  ],
  exports: [
    PrismaService,
    InMemoryEventBus,
    SensorSignatureGuard,
    ActuatorSignatureGuard,
    CLOCK,
    ID_GENERATOR,
    UNIT_OF_WORK,
    EVENT_BUS,
  ],
})
export class PlatformModule {}
