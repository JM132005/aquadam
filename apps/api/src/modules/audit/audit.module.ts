import { Global, Module } from '@nestjs/common';
import { AUDIT_TRAIL, CLOCK, type ClockPort } from '../../shared-kernel/application/ports';
import { PrismaService } from '../../platform/persistence/prisma.service';
import { AUDIT_REPOSITORY } from './application/ports/out';
import { CONSULTAR_AUDITORIA } from './application/ports/in';
import { ConsultarAuditoriaService, RegistrarAuditoriaService } from './application/use-cases/auditoria.service';
import { PrismaAuditRepository } from './infrastructure/out/prisma-audit.repository';
import { AuditoriaController } from './infrastructure/in/auditoria.controller';

/** @Global: todos los módulos inyectan AUDIT_TRAIL sin importar este módulo explícitamente. */
@Global()
@Module({
  controllers: [AuditoriaController],
  providers: [
    { provide: AUDIT_REPOSITORY, inject: [PrismaService], useFactory: (p: PrismaService) => new PrismaAuditRepository(p) },
    {
      provide: AUDIT_TRAIL,
      inject: [AUDIT_REPOSITORY, CLOCK],
      useFactory: (r: PrismaAuditRepository, c: ClockPort) => new RegistrarAuditoriaService(r, c),
    },
    {
      provide: CONSULTAR_AUDITORIA,
      inject: [AUDIT_REPOSITORY, CLOCK],
      useFactory: (r: PrismaAuditRepository, c: ClockPort) => new ConsultarAuditoriaService(r, c),
    },
  ],
  exports: [AUDIT_TRAIL],
})
export class AuditModule {}
