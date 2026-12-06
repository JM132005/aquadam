import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../../../platform/persistence/prisma.service';
import type { EntradaAuditoria } from '../../domain/cadena-auditoria';
import type { AuditRepository, FiltroAuditoriaVista } from '../../application/ports/out';

/** Clave arbitraria del candado transaccional que serializa la cola de la cadena. */
const CANDADO_AUDITORIA = 7_340_001;

type Fila = Prisma.AuditLogGetPayload<object>;

const aEntrada = (f: Fila): EntradaAuditoria & { id: string; ip: string | null } => ({
  id: f.id,
  secuencia: Number(f.secuencia),
  ts: f.ts,
  actorId: f.actorId,
  actorNombre: f.actorNombre,
  actorRol: f.actorRol,
  accion: f.accion,
  entidad: f.entidad,
  entidadId: f.entidadId,
  resultado: f.resultado,
  detalle: (f.detalle ?? {}) as Record<string, unknown>,
  hashPrevio: f.hashPrevio,
  hash: f.hash,
  ip: f.ip,
});

export class PrismaAuditRepository implements AuditRepository {
  constructor(private readonly prisma: PrismaService) {}

  async bloquearYObtenerUltimoHash() {
    const db = this.prisma.db();
    // Si no hay transacción abierta, el candado dura solo esta sentencia: aceptable para registros sueltos
    // (p.ej. el filtro HTTP). Los casos de uso críticos siempre auditan dentro de su transacción.
    await db.$executeRaw`SELECT pg_advisory_xact_lock(${CANDADO_AUDITORIA})`;
    const ultimo = await db.auditLog.findFirst({ orderBy: { secuencia: 'desc' }, select: { hash: true } });
    return ultimo?.hash ?? null;
  }

  async insertar(e: Omit<EntradaAuditoria, 'secuencia'> & { ip: string | null; traceId: string | null }) {
    await this.prisma.db().auditLog.create({
      data: {
        ts: e.ts,
        actorId: e.actorId,
        actorNombre: e.actorNombre,
        actorRol: e.actorRol,
        accion: e.accion,
        entidad: e.entidad,
        entidadId: e.entidadId,
        resultado: e.resultado,
        detalle: e.detalle as Prisma.InputJsonValue,
        ip: e.ip,
        traceId: e.traceId,
        hashPrevio: e.hashPrevio,
        hash: e.hash,
      },
    });
  }

  async listar(f: FiltroAuditoriaVista) {
    const where: Prisma.AuditLogWhereInput = {
      ...(f.actorId ? { actorId: f.actorId } : {}),
      ...(f.accion ? { accion: { contains: f.accion, mode: 'insensitive' } } : {}),
      ...(f.entidad ? { entidad: f.entidad } : {}),
      ...(f.desde || f.hasta ? { ts: { gte: f.desde, lte: f.hasta } } : {}),
    };
    const [total, filas] = await Promise.all([
      this.prisma.db().auditLog.count({ where }),
      this.prisma.db().auditLog.findMany({
        where,
        orderBy: { secuencia: 'desc' },
        skip: (f.pagina - 1) * f.tamano,
        take: f.tamano,
      }),
    ]);
    return { total, items: filas.map(aEntrada) };
  }

  async *recorrer(lote: number) {
    let desde = 0n;
    for (;;) {
      const filas = await this.prisma.auditLog.findMany({
        where: { secuencia: { gt: desde } },
        orderBy: { secuencia: 'asc' },
        take: lote,
      });
      if (!filas.length) return;
      yield filas.map(aEntrada);
      desde = filas[filas.length - 1]!.secuencia;
    }
  }
}
