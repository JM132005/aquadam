import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import type { Permiso } from '@aquadam/contracts';
import type { Actor } from '../../shared-kernel/domain/actor';

export const PUBLICO = 'aquadam:publico';
export const PERMISOS_REQUERIDOS = 'aquadam:permisos';

/** Endpoint accesible sin sesión (rol VISITANTE). */
export const Publico = () => SetMetadata(PUBLICO, true);

/** Control grueso en el adaptador HTTP. El caso de uso vuelve a verificar (defensa en profundidad). */
export const RequierePermiso = (...permisos: Permiso[]) => SetMetadata(PERMISOS_REQUERIDOS, permisos);

/** Inyecta el Actor autenticado en el handler. */
export const ActorActual = createParamDecorator((_: unknown, ctx: ExecutionContext): Actor => {
  return ctx.switchToHttp().getRequest().actor;
});
