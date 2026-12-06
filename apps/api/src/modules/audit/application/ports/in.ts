import type { Actor } from '../../../../shared-kernel/domain/actor';
import type { ResultadoVerificacion } from '../../domain/cadena-auditoria';
import type { AuditRepository, FiltroAuditoriaVista } from './out';

export interface ConsultarAuditoria {
  listar(f: FiltroAuditoriaVista, actor: Actor): ReturnType<AuditRepository['listar']>;
  verificarCadena(actor: Actor): Promise<ResultadoVerificacion & { verificadaEn: Date }>;
}

export const CONSULTAR_AUDITORIA = Symbol('ConsultarAuditoria');
