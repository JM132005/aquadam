import type { EntradaAuditoria } from '../../domain/cadena-auditoria';

export interface FiltroAuditoriaVista {
  actorId?: string;
  accion?: string;
  entidad?: string;
  desde?: Date;
  hasta?: Date;
  pagina: number;
  tamano: number;
}

export interface AuditRepository {
  /**
   * Devuelve el último hash BLOQUEANDO la cola de la cadena hasta el fin de la transacción
   * (pg_advisory_xact_lock), para que dos inserciones concurrentes no tomen el mismo previo.
   */
  bloquearYObtenerUltimoHash(): Promise<string | null>;
  insertar(e: Omit<EntradaAuditoria, 'secuencia'> & { ip: string | null; traceId: string | null }): Promise<void>;
  listar(f: FiltroAuditoriaVista): Promise<{ items: (EntradaAuditoria & { id: string; ip: string | null })[]; total: number }>;
  /** Recorre toda la cadena por lotes en orden de secuencia. */
  recorrer(lote: number): AsyncIterable<EntradaAuditoria[]>;
}

export const AUDIT_REPOSITORY = Symbol('AuditRepository');
