import { DomainError } from '../domain/domain-error';
import type { Actor } from '../domain/actor';
import type { AuditTrailPort, UnitOfWorkPort } from './ports';

export interface ContextoAuditoria {
  actor: Actor;
  accion: string;
  entidad: string;
  entidadId: string | null;
}

/**
 * Ejecuta un caso de uso dentro de una transacción.
 *  - Éxito: el propio caso de uso registra la auditoría OK DENTRO de `fn` (misma transacción, RN-08).
 *  - Regla violada: la transacción se revierte y el intento se audita como DENEGADO fuera de ella,
 *    para que el rechazo quede registrado aunque no haya cambios (criterio de aceptación de REQ-C01).
 */
export async function ejecutarAuditado<T>(
  deps: { uow: UnitOfWorkPort; audit: AuditTrailPort },
  ctx: ContextoAuditoria,
  fn: () => Promise<T>,
): Promise<T> {
  try {
    return await deps.uow.run(fn);
  } catch (e) {
    if (e instanceof DomainError && !e.auditado) {
      await deps.audit
        .registrar({ ...ctx, resultado: 'DENEGADO', detalle: { codigo: e.codigo, ...e.detalle } })
        .catch(() => undefined);
      e.auditado = true;
    }
    throw e;
  }
}
