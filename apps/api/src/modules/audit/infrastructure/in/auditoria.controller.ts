import { Controller, Get, Inject, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  FiltroAuditoriaSchema,
  type AuditEntryDto,
  type FiltroAuditoria,
  type Pagina,
  type VerificacionCadenaDto,
} from '@aquadam/contracts';
import { ActorActual, RequierePermiso } from '../../../../platform/security/decorators';
import { ZodPipe } from '../../../../platform/http/zod-body.pipe';
import type { Actor } from '../../../../shared-kernel/domain/actor';
import { CONSULTAR_AUDITORIA, type ConsultarAuditoria } from '../../application/ports/in';

@ApiTags('auditoria')
@ApiBearerAuth()
@Controller('api/v1/auditoria')
@RequierePermiso('AUDITORIA_VER')
export class AuditoriaController {
  constructor(@Inject(CONSULTAR_AUDITORIA) private readonly consultar: ConsultarAuditoria) {}

  @Get()
  async listar(@Query(new ZodPipe(FiltroAuditoriaSchema)) f: FiltroAuditoria, @ActorActual() actor: Actor): Promise<Pagina<AuditEntryDto>> {
    const r = await this.consultar.listar(f, actor);
    return {
      total: r.total,
      pagina: f.pagina,
      tamano: f.tamano,
      items: r.items.map((e) => ({
        id: e.id,
        secuencia: e.secuencia,
        ts: e.ts.toISOString(),
        actor: { id: e.actorId, nombre: e.actorNombre, rol: e.actorRol },
        accion: e.accion,
        entidad: e.entidad,
        entidadId: e.entidadId,
        resultado: e.resultado,
        detalle: e.detalle,
        ip: e.ip,
        hash: e.hash,
        hashPrevio: e.hashPrevio,
      })),
    };
  }

  @Get('verificacion')
  async verificar(@ActorActual() actor: Actor): Promise<VerificacionCadenaDto> {
    const r = await this.consultar.verificarCadena(actor);
    return { ...r, verificadaEn: r.verificadaEn.toISOString() };
  }
}
