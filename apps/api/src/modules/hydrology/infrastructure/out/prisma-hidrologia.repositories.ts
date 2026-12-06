import { Prisma } from '@prisma/client';
import type { PrismaService } from '../../../../platform/persistence/prisma.service';
import type { CalidadLectura, EstadoSensor, Umbral } from '../../domain/hidrologia';
import type {
  EmbalseRepository,
  EmbalseVista,
  LecturaRepository,
  SensorRepository,
  SensorVista,
} from '../../application/ports/out';

const n = (d: Prisma.Decimal | null) => (d === null ? null : Number(d));

export class PrismaEmbalseRepository implements EmbalseRepository {
  constructor(private readonly prisma: PrismaService) {}

  private map(e: Prisma.EmbalseGetPayload<object>): EmbalseVista {
    return {
      id: e.id, codigo: e.codigo, nombre: e.nombre, rio: e.rio,
      cotaCoronacionM: Number(e.cotaCoronacionM), cotaCriticaM: Number(e.cotaCriticaM),
      nivelMinOperacionM: Number(e.nivelMinOperacionM), capacidadHm3: Number(e.capacidadHm3),
      latitud: Number(e.latitud), longitud: Number(e.longitud),
    };
  }

  async listar() {
    return (await this.prisma.db().embalse.findMany({ orderBy: { nombre: 'asc' } })).map((e) => this.map(e));
  }

  async porId(id: string) {
    const e = await this.prisma.db().embalse.findUnique({ where: { id } });
    return e ? this.map(e) : null;
  }

  async umbralesVigentes(embalseId: string, en: Date): Promise<Umbral[]> {
    const filas = await this.prisma.db().umbralAlerta.findMany({
      where: { embalseId, vigenteDesde: { lte: en }, OR: [{ vigenteHasta: null }, { vigenteHasta: { gt: en } }] },
      orderBy: { valorMinM: 'asc' },
    });
    return filas.map((u) => ({ nivel: u.nivel, valorMinM: Number(u.valorMinM), valorMaxM: Number(u.valorMaxM) }));
  }
}

export class PrismaSensorRepository implements SensorRepository {
  constructor(private readonly prisma: PrismaService) {}

  private map(s: Prisma.SensorNivelGetPayload<object>): SensorVista {
    return {
      id: s.id, codigo: s.codigo, embalseId: s.embalseId, tipo: s.tipo, estado: s.estado, unidad: s.unidad,
      rangoMin: Number(s.rangoMin), rangoMax: Number(s.rangoMax), saltoMaximo: Number(s.saltoMaximo),
      ultimoHeartbeat: s.ultimoHeartbeat, ultimoValor: n(s.ultimoValor),
    };
  }

  async porCodigo(codigo: string) {
    const s = await this.prisma.db().sensorNivel.findUnique({ where: { codigo } });
    return s ? this.map(s) : null;
  }
  async porId(id: string) {
    const s = await this.prisma.db().sensorNivel.findUnique({ where: { id } });
    return s ? this.map(s) : null;
  }
  async deEmbalse(embalseId: string) {
    return (await this.prisma.db().sensorNivel.findMany({ where: { embalseId }, orderBy: { codigo: 'asc' } })).map((s) => this.map(s));
  }
  async todos() {
    return (await this.prisma.db().sensorNivel.findMany({ orderBy: { codigo: 'asc' } })).map((s) => this.map(s));
  }
  async registrarHeartbeat(id: string, ts: Date, valor: number) {
    await this.prisma.db().sensorNivel.update({ where: { id }, data: { ultimoHeartbeat: ts, ultimoValor: valor } });
  }
  async cambiarEstado(id: string, estado: EstadoSensor) {
    await this.prisma.db().sensorNivel.update({ where: { id }, data: { estado } });
  }
}

export class PrismaLecturaRepository implements LecturaRepository {
  constructor(private readonly prisma: PrismaService) {}

  async insertarLote(l: { sensorId: string; ts: Date; valor: number; calidad: CalidadLectura }[]) {
    if (!l.length) return 0;
    const r = await this.prisma.db().lecturaHidrologica.createMany({ data: l, skipDuplicates: true });
    return r.count;
  }

  async ultimas(sensorIds: string[], desde: Date) {
    if (!sensorIds.length) return [];
    const filas = await this.prisma.db().lecturaHidrologica.findMany({
      where: { sensorId: { in: sensorIds }, ts: { gte: desde } },
      orderBy: { ts: 'asc' },
      select: { sensorId: true, ts: true, valor: true, calidad: true },
    });
    return filas.map((f) => ({ ...f, valor: Number(f.valor) }));
  }

  /** Agregación en BD con date_bin (PostgreSQL 14+): promedio por intervalo, solo lecturas no descartadas. */
  async serie(sensorId: string, desde: Date, hasta: Date, agregacion: 'RAW' | '5M' | '1H') {
    if (agregacion === 'RAW') {
      const filas = await this.prisma.db().lecturaHidrologica.findMany({
        where: { sensorId, ts: { gte: desde, lte: hasta } },
        orderBy: { ts: 'asc' },
        take: 5000,
        select: { ts: true, valor: true, calidad: true },
      });
      return filas.map((f) => ({ ...f, valor: Number(f.valor) }));
    }
    const intervalo = agregacion === '5M' ? '5 minutes' : '1 hour';
    const filas = await this.prisma.db().$queryRaw<{ ts: Date; valor: number; sospechosas: bigint }[]>`
      SELECT date_bin(${intervalo}::interval, ts, TIMESTAMP '2000-01-01') AS ts,
             AVG(valor)::float8 AS valor,
             COUNT(*) FILTER (WHERE calidad = 'SOSPECHOSA') AS sospechosas
      FROM lecturas_hidrologicas
      WHERE sensor_id = ${sensorId}::uuid AND ts BETWEEN ${desde} AND ${hasta} AND calidad <> 'DESCARTADA'
      GROUP BY 1 ORDER BY 1`;
    return filas.map((f) => ({ ts: f.ts, valor: f.valor, calidad: (f.sospechosas > 0n ? 'SOSPECHOSA' : 'VALIDA') as CalidadLectura }));
  }
}
