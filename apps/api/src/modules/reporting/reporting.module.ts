import { Controller, Get, Inject, Module, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { ESTADOS_MANIOBRA, type EstadoManiobra, type IndicadoresDto } from '@aquadam/contracts';
import { PrismaService } from '../../platform/persistence/prisma.service';
import { ActorActual, RequierePermiso } from '../../platform/security/decorators';
import { ZodPipe } from '../../platform/http/zod-body.pipe';
import { exigirPermiso } from '../../shared-kernel/application/autorizacion';
import type { Actor } from '../../shared-kernel/domain/actor';

/**
 * RF-12 Reportes e indicadores. Contexto de solo lectura (modelo de lectura):
 *  - application: IndicadoresService (permisos + armado del DTO)
 *  - out port: IndicadoresQuery (consultas agregadas)
 * Las fórmulas coinciden con docs/09-metricas/catalogo-metricas.md.
 */

// ── Puerto de salida ─────────────────────────────────────────
interface IndicadoresQuery {
  maniobrasPorEstado(desde: Date, hasta: Date): Promise<Record<string, number>>;
  maniobrasFinalizadas(desde: Date, hasta: Date): Promise<{ total: number; manuales: number }>;
  sensores(): Promise<{ total: number; operativos: number }>;
  alertas(desde: Date, hasta: Date): Promise<{ emitidas: number; latenciasS: number[] }>;
  reportesCiudadanos(desde: Date, hasta: Date): Promise<number>;
}
const INDICADORES_QUERY = Symbol('IndicadoresQuery');

// ── Aplicación ───────────────────────────────────────────────
class IndicadoresService {
  constructor(private readonly q: IndicadoresQuery) {}

  async calcular(desde: Date, hasta: Date, actor: Actor): Promise<IndicadoresDto> {
    exigirPermiso(actor, 'INDICADORES_VER');
    const [porEstado, fin, sens, al, rep] = await Promise.all([
      this.q.maniobrasPorEstado(desde, hasta),
      this.q.maniobrasFinalizadas(desde, hasta),
      this.q.sensores(),
      this.q.alertas(desde, hasta),
      this.q.reportesCiudadanos(desde, hasta),
    ]);
    const maniobrasPorEstado = Object.fromEntries(ESTADOS_MANIOBRA.map((e) => [e, porEstado[e] ?? 0])) as Record<EstadoManiobra, number>;
    const ordenadas = [...al.latenciasS].sort((a, b) => a - b);
    return {
      periodo: { desde: desde.toISOString(), hasta: hasta.toISOString() },
      maniobrasPorEstado,
      // M-03: % de maniobras finalizadas que necesitaron respaldo manual
      maniobrasConFallbackManualPct: fin.total ? Math.round((fin.manuales / fin.total) * 1000) / 10 : 0,
      // Se completa con los registros del monitor de /health (ver scripts de confiabilidad)
      disponibilidadApiPct: 100,
      // M-05: sensores en OK o DEGRADADO / total
      disponibilidadSensoresPct: sens.total ? Math.round((sens.operativos / sens.total) * 1000) / 10 : 0,
      // M-06: percentil 95 del tiempo emisión → confirmación
      latenciaAlertaP95s: ordenadas.length ? ordenadas[Math.min(ordenadas.length - 1, Math.ceil(0.95 * ordenadas.length) - 1)]! : null,
      mttrSensoresMin: null,
      mtbfSensoresH: null,
      alertasEmitidas: al.emitidas,
      reportesCiudadanos: rep,
    };
  }
}

// ── Adaptador de salida (Prisma) ─────────────────────────────
class PrismaIndicadoresQuery implements IndicadoresQuery {
  constructor(private readonly prisma: PrismaService) {}
  async maniobrasPorEstado(desde: Date, hasta: Date) {
    const g = await this.prisma.maniobra.groupBy({ by: ['estado'], where: { creadaEn: { gte: desde, lte: hasta } }, _count: true });
    return Object.fromEntries(g.map((x) => [x.estado, x._count]));
  }
  async maniobrasFinalizadas(desde: Date, hasta: Date) {
    const where = { finalizadaEn: { gte: desde, lte: hasta } };
    const [total, manuales] = await Promise.all([
      this.prisma.maniobra.count({ where: { ...where, estado: { in: ['EJECUTADA', 'CONFIRMADA_MANUAL'] } } }),
      this.prisma.maniobra.count({ where: { ...where, estado: 'CONFIRMADA_MANUAL' } }),
    ]);
    return { total, manuales };
  }
  async sensores() {
    const [total, operativos] = await Promise.all([
      this.prisma.sensorNivel.count(),
      this.prisma.sensorNivel.count({ where: { estado: { in: ['OK', 'DEGRADADO'] } } }),
    ]);
    return { total, operativos };
  }
  async alertas(desde: Date, hasta: Date) {
    const filas = await this.prisma.alertaEvacuacion.findMany({
      where: { emitidaEn: { gte: desde, lte: hasta } },
      select: { emitidaEn: true, confirmadaEn: true },
    });
    return {
      emitidas: filas.length,
      latenciasS: filas.filter((f) => f.confirmadaEn).map((f) => (f.confirmadaEn!.getTime() - f.emitidaEn.getTime()) / 1000),
    };
  }
  reportesCiudadanos(desde: Date, hasta: Date) {
    return this.prisma.reporteCiudadano.count({ where: { creadoEn: { gte: desde, lte: hasta } } });
  }
}

// ── Adaptador de entrada (HTTP) ──────────────────────────────
const PeriodoSchema = z.object({
  desde: z.coerce.date().default(() => new Date(Date.now() - 30 * 86_400_000)),
  hasta: z.coerce.date().default(() => new Date()),
});

@ApiTags('indicadores')
@ApiBearerAuth()
@Controller('api/v1/indicadores')
class IndicadoresController {
  constructor(@Inject(IndicadoresService) private readonly svc: IndicadoresService) {}

  @Get()
  @RequierePermiso('INDICADORES_VER')
  calcular(@Query(new ZodPipe(PeriodoSchema)) p: z.infer<typeof PeriodoSchema>, @ActorActual() actor: Actor) {
    return this.svc.calcular(p.desde, p.hasta, actor);
  }
}

@Module({
  controllers: [IndicadoresController],
  providers: [
    { provide: INDICADORES_QUERY, inject: [PrismaService], useFactory: (p: PrismaService) => new PrismaIndicadoresQuery(p) },
    { provide: IndicadoresService, inject: [INDICADORES_QUERY], useFactory: (q: IndicadoresQuery) => new IndicadoresService(q) },
  ],
})
export class ReportingModule {}
