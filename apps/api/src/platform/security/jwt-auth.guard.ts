import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { DomainError } from '../../shared-kernel/domain/domain-error';
import type { Actor } from '../../shared-kernel/domain/actor';
import { PUBLICO, PERMISOS_REQUERIDOS } from './decorators';

export interface JwtPayload {
  sub: string;
  nombre: string;
  rol: string;
  permisos: string[];
  tv: number;
}

/**
 * Guard global (RF-01, RF-02, 14.6): toda ruta exige token salvo las marcadas @Publico().
 * Construye el Actor y verifica los permisos declarados con @RequierePermiso().
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const req = ctx.switchToHttp().getRequest<Request & { actor?: Actor; traceId?: string }>();
    const publico = this.reflector.getAllAndOverride<boolean>(PUBLICO, [ctx.getHandler(), ctx.getClass()]);
    const token = this.extraerToken(req);

    if (!token) {
      if (publico) return true;
      throw new DomainError('NO_AUTENTICADO', 'Falta el token de acceso');
    }

    let payload: JwtPayload;
    try {
      payload = await this.jwt.verifyAsync<JwtPayload>(token);
    } catch {
      if (publico) return true;
      throw new DomainError('NO_AUTENTICADO', 'Token inválido o expirado');
    }

    req.actor = {
      id: payload.sub,
      nombre: payload.nombre,
      rol: payload.rol,
      permisos: new Set(payload.permisos),
      ip: req.ip,
      traceId: req.traceId,
    };

    const requeridos = this.reflector.getAllAndOverride<string[]>(PERMISOS_REQUERIDOS, [ctx.getHandler(), ctx.getClass()]);
    if (requeridos?.length && !requeridos.every((p) => req.actor!.permisos.has(p))) {
      throw new DomainError('PERMISO_DENEGADO', `Ruta exige ${requeridos.join(', ')}`, { requeridos });
    }
    return true;
  }

  private extraerToken(req: Request): string | null {
    const h = req.headers.authorization;
    if (h?.startsWith('Bearer ')) return h.slice(7);
    return null;
  }
}
