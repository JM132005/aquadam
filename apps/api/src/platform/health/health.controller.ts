import { Controller, Get, Res } from '@nestjs/common';
import type { Response } from 'express';
import type { SaludDto } from '@aquadam/contracts';
import { Publico } from '../security/decorators';
import { PrismaService } from '../persistence/prisma.service';
import { env } from '../config/env';

/**
 * Salud del servicio (RNF-04, RNF-05, 14.4).
 *  - /health/live: el proceso responde; incluye versión y commit → identifica la versión evaluada.
 *  - /health/ready: dependencias (BD, actuador). Lo consulta el monitor de disponibilidad cada 30 s;
 *    con esos registros se calculan disponibilidad, MTBF y MTTR de la API.
 */
@Controller('health')
@Publico()
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('live')
  live() {
    const e = env();
    return { estado: 'OK', version: e.APP_VERSION, commit: e.GIT_COMMIT, ambiente: e.NODE_ENV };
  }

  @Get('ready')
  async ready(@Res() res: Response) {
    const e = env();
    const dependencias: SaludDto['dependencias'] = {};
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      dependencias['baseDatos'] = 'OK';
    } catch {
      dependencias['baseDatos'] = 'FALLA';
    }
    try {
      const r = await fetch(`${e.ACTUATOR_URL}/salud`, { signal: AbortSignal.timeout(2000) });
      dependencias['actuador'] = r.ok ? 'OK' : 'FALLA';
    } catch {
      dependencias['actuador'] = 'FALLA';
    }
    const cuerpo: SaludDto = {
      estado: dependencias['baseDatos'] === 'OK' ? (dependencias['actuador'] === 'OK' ? 'OK' : 'DEGRADADO') : 'DEGRADADO',
      version: e.APP_VERSION,
      commit: e.GIT_COMMIT,
      ambiente: e.NODE_ENV,
      dependencias,
    };
    res.status(dependencias['baseDatos'] === 'OK' ? 200 : 503).json(cuerpo);
  }
}
