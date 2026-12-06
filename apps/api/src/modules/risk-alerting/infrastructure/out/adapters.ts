import { Logger } from '@nestjs/common';
import type { EstadoAlerta, Prisma } from '@prisma/client';
import type { PrismaService } from '../../../../platform/persistence/prisma.service';
import { DomainError } from '../../../../shared-kernel/domain/domain-error';
import { AlertaEvacuacion } from '../../domain/alerta-evacuacion';
import type { AlertaRepository, PushNotifierPort, SuscriptoresPort, ZonaRepository, ZonaVista } from '../../application/ports/out';

interface FilaZona {
  id: string;
  nombre: string;
  embalse_id: string;
  nivel_riesgo: ZonaVista['nivelRiesgo'];
  poblacion_estimada: number;
  distancia_presa_km: string;
  rutas_evacuacion: string[];
  geojson: string;
}

/** Geometrías PostGIS → GeoJSON en la consulta (ST_AsGeoJSON). */
export class PrismaZonaRepository implements ZonaRepository {
  constructor(private readonly prisma: PrismaService) {}

  private map(f: FilaZona): ZonaVista {
    return {
      id: f.id, nombre: f.nombre, embalseId: f.embalse_id, nivelRiesgo: f.nivel_riesgo,
      poblacionEstimada: f.poblacion_estimada, distanciaPresaKm: Number(f.distancia_presa_km),
      rutasEvacuacion: f.rutas_evacuacion, geometria: JSON.parse(f.geojson),
    };
  }

  async todas() {
    const filas = await this.prisma.db().$queryRaw<FilaZona[]>`
      SELECT id, nombre, embalse_id, nivel_riesgo, poblacion_estimada, distancia_presa_km, rutas_evacuacion, ST_AsGeoJSON(geom) AS geojson
      FROM zonas_riesgo ORDER BY distancia_presa_km`;
    return filas.map((f) => this.map(f));
  }

  async deEmbalse(embalseId: string) {
    const filas = await this.prisma.db().$queryRaw<FilaZona[]>`
      SELECT id, nombre, embalse_id, nivel_riesgo, poblacion_estimada, distancia_presa_km, rutas_evacuacion, ST_AsGeoJSON(geom) AS geojson
      FROM zonas_riesgo WHERE embalse_id = ${embalseId}::uuid ORDER BY distancia_presa_km`;
    return filas.map((f) => this.map(f));
  }

  async porId(id: string) {
    const filas = await this.prisma.db().$queryRaw<FilaZona[]>`
      SELECT id, nombre, embalse_id, nivel_riesgo, poblacion_estimada, distancia_presa_km, rutas_evacuacion, ST_AsGeoJSON(geom) AS geojson
      FROM zonas_riesgo WHERE id = ${id}::uuid`;
    return filas[0] ? this.map(filas[0]) : null;
  }
}

type FilaAlerta = Prisma.AlertaEvacuacionGetPayload<{ include: { emitidaPor: { select: { id: true; nombre: true } } } }>;

export class PrismaAlertaRepository implements AlertaRepository {
  constructor(private readonly prisma: PrismaService) {}

  private aDominio(f: FilaAlerta) {
    return AlertaEvacuacion.reconstituir({
      id: f.id, zonaId: f.zonaId, nivel: f.nivel, mensaje: f.mensaje, estado: f.estado,
      emitidaPor: f.emitidaPor, emitidaEn: f.emitidaEn, confirmadaEn: f.confirmadaEn, cerradaEn: f.cerradaEn,
      enviados: f.enviados, entregados: f.entregados, justificacion: f.justificacion, version: f.version,
    });
  }

  private readonly include = { emitidaPor: { select: { id: true, nombre: true } } } as const;

  async porId(id: string) {
    const f = await this.prisma.db().alertaEvacuacion.findUnique({ where: { id }, include: this.include });
    return f ? this.aDominio(f) : null;
  }

  async activaDeZona(zonaId: string) {
    const f = await this.prisma.db().alertaEvacuacion.findFirst({
      where: { zonaId, estado: { in: ['EMITIDA', 'CONFIRMADA'] } },
      include: this.include,
    });
    return f ? this.aDominio(f) : null;
  }

  async zonasConAlertaConfirmada(zonaIds: string[]) {
    const filas = await this.prisma.db().alertaEvacuacion.findMany({
      where: { zonaId: { in: zonaIds }, estado: 'CONFIRMADA' },
      select: { zonaId: true },
    });
    return new Set(filas.map((f) => f.zonaId));
  }

  async guardar(a: AlertaEvacuacion) {
    const s = a.snapshot();
    const db = this.prisma.db();
    const existe = await db.alertaEvacuacion.findUnique({ where: { id: s.id }, select: { id: true } });
    if (!existe) {
      await db.alertaEvacuacion.create({
        data: { id: s.id, zonaId: s.zonaId, nivel: s.nivel, mensaje: s.mensaje, estado: s.estado, emitidaPorId: s.emitidaPor.id, emitidaEn: s.emitidaEn },
      });
      return;
    }
    const r = await db.alertaEvacuacion.updateMany({
      where: { id: s.id, version: a.version },
      data: {
        estado: s.estado, confirmadaEn: s.confirmadaEn, cerradaEn: s.cerradaEn, enviados: s.enviados,
        entregados: s.entregados, justificacion: s.justificacion, version: { increment: 1 },
      },
    });
    if (r.count === 0) throw new DomainError('CONFLICTO_CONCURRENCIA', `Alerta ${s.id}`);
    a.versionPersistida();
  }

  async listar(f: { estado?: string; desde?: Date }) {
    const estado: Prisma.AlertaEvacuacionWhereInput['estado'] =
      f.estado === 'ACTIVAS' ? { in: ['EMITIDA', 'CONFIRMADA'] } : (f.estado as EstadoAlerta | undefined);
    const filas = await this.prisma.db().alertaEvacuacion.findMany({
      where: { ...(f.estado ? { estado } : {}), ...(f.desde ? { emitidaEn: { gte: f.desde } } : {}) },
      include: this.include,
      orderBy: { emitidaEn: 'desc' },
      take: 200,
    });
    return filas.map((x) => this.aDominio(x));
  }

  async suscritosPorZona() {
    const filas = await this.prisma.db().$queryRaw<{ zona_id: string; n: bigint }[]>`
      SELECT z.id AS zona_id, COUNT(s.id) AS n
      FROM zonas_riesgo z LEFT JOIN ciudadanos_suscritos s ON s.activo AND ST_Contains(z.geom, s.ubicacion)
      GROUP BY z.id`;
    return new Map(filas.map((f) => [f.zona_id, Number(f.n)]));
  }
}

export class PostgisSuscriptores implements SuscriptoresPort {
  constructor(private readonly prisma: PrismaService) {}
  async tokensEnZona(zonaId: string) {
    const filas = await this.prisma.db().$queryRaw<{ push_token: string }[]>`
      SELECT s.push_token FROM ciudadanos_suscritos s JOIN zonas_riesgo z ON z.id = ${zonaId}::uuid
      WHERE s.activo AND s.push_token IS NOT NULL
        AND ST_DWithin(z.geom::geography, s.ubicacion::geography, s.radio_m)`;
    return filas.map((f) => f.push_token);
  }
}

/** Adaptador de desarrollo/pruebas: registra el envío en el log y simula 95 % de entregas. */
export class FakePushNotifier implements PushNotifierPort {
  private readonly log = new Logger('PushFake');
  async enviar(tokens: string[], titulo: string) {
    this.log.log({ destinatarios: tokens.length, titulo }, 'Push simulado');
    return { enviados: tokens.length, entregados: Math.floor(tokens.length * 0.95) };
  }
}

/** Adaptador real: Expo Push API (que a su vez usa FCM/APNs). Lotes de 100, timeout 5 s. */
export class ExpoPushNotifier implements PushNotifierPort {
  constructor(private readonly accessToken?: string) {}
  async enviar(tokens: string[], titulo: string, cuerpo: string, datos: Record<string, string>) {
    let entregados = 0;
    for (let i = 0; i < tokens.length; i += 100) {
      const lote = tokens.slice(i, i + 100).map((to) => ({ to, title: titulo, body: cuerpo, data: datos, priority: 'high', sound: 'default' }));
      const r = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...(this.accessToken ? { authorization: `Bearer ${this.accessToken}` } : {}) },
        body: JSON.stringify(lote),
        signal: AbortSignal.timeout(5000),
      });
      if (!r.ok) continue;
      const body = (await r.json()) as { data?: { status: string }[] };
      entregados += body.data?.filter((x) => x.status === 'ok').length ?? 0;
    }
    return { enviados: tokens.length, entregados };
  }
}
