import { createHash } from 'node:crypto';
import type { AuditTrailPort, ClockPort, RegistroAuditoria } from '../../../../shared-kernel/application/ports';
import { exigirPermiso } from '../../../../shared-kernel/application/autorizacion';
import type { Actor } from '../../../../shared-kernel/domain/actor';
import { HASH_GENESIS, contenidoAHashear, verificarCadena, type EntradaAuditoria } from '../../domain/cadena-auditoria';
import type { ConsultarAuditoria } from '../ports/in';
import type { AuditRepository, FiltroAuditoriaVista } from '../ports/out';

export const sha256 = (t: string) => createHash('sha256').update(t, 'utf8').digest('hex');

/**
 * Implementa AuditTrailPort para TODO el sistema (RF-10).
 * Si se llama dentro de una transacción de otro caso de uso, el INSERT participa de ella (RN-08):
 * si la operación de negocio se revierte, su registro de auditoría también.
 * @req RF-10 @req RN-08
 */
export class RegistrarAuditoriaService implements AuditTrailPort {
  constructor(
    private readonly repo: AuditRepository,
    private readonly clock: ClockPort,
  ) {}

  async registrar(r: RegistroAuditoria): Promise<void> {
    const hashPrevio = (await this.repo.bloquearYObtenerUltimoHash()) ?? HASH_GENESIS;
    const base: Omit<EntradaAuditoria, 'hash' | 'secuencia'> = {
      ts: this.clock.now(),
      actorId: r.actor.rol === 'SISTEMA' ? null : r.actor.id,
      actorNombre: r.actor.nombre,
      actorRol: r.actor.rol,
      accion: r.accion,
      entidad: r.entidad,
      entidadId: r.entidadId,
      resultado: r.resultado,
      detalle: r.detalle ?? {},
      hashPrevio,
    };
    await this.repo.insertar({
      ...base,
      hash: sha256(contenidoAHashear(base)),
      ip: r.actor.ip ?? null,
      traceId: r.actor.traceId ?? null,
    });
  }
}

export class ConsultarAuditoriaService implements ConsultarAuditoria {
  constructor(
    private readonly repo: AuditRepository,
    private readonly clock: ClockPort,
  ) {}

  listar(f: FiltroAuditoriaVista, actor: Actor) {
    exigirPermiso(actor, 'AUDITORIA_VER');
    return this.repo.listar(f);
  }

  /** @req RF-10 — detecta cualquier alteración posterior de la bitácora. */
  async verificarCadena(actor: Actor) {
    exigirPermiso(actor, 'AUDITORIA_VER');
    let previo = HASH_GENESIS;
    let total = 0;
    for await (const lote of this.repo.recorrer(1000)) {
      const r = verificarCadena(lote, sha256, previo);
      if (!r.integra) return { ...r, registrosVerificados: total + r.registrosVerificados, verificadaEn: this.clock.now() };
      total += lote.length;
      previo = lote[lote.length - 1]!.hash;
    }
    return { integra: true, registrosVerificados: total, primerQuiebre: null, verificadaEn: this.clock.now() };
  }
}
