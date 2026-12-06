import { DomainError } from '../domain/domain-error';
import type { Actor } from '../domain/actor';

/**
 * Control fino de permisos dentro del caso de uso (RF-02, 14.6).
 * Aunque el guard HTTP ya filtró por rol, el caso de uso vuelve a verificar:
 * así la regla se cumple aunque el caso de uso se invoque desde otro adaptador (job, WebSocket, CLI).
 */
export function exigirPermiso(actor: Actor, permiso: string): void {
  if (!actor.permisos.has(permiso)) {
    throw new DomainError('PERMISO_DENEGADO', `El actor ${actor.id} (${actor.rol}) no tiene ${permiso}`, { permiso });
  }
}
