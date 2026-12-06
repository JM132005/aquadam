import { exigirPermiso } from '../../../../shared-kernel/application/autorizacion';
import { ejecutarAuditado } from '../../../../shared-kernel/application/ejecutar-auditado';
import { DomainError } from '../../../../shared-kernel/domain/domain-error';
import type { Actor } from '../../../../shared-kernel/domain/actor';
import { Maniobra } from '../../domain/model/maniobra';
import type { SolicitarManiobra, SolicitarManiobraCmd } from '../ports/in';
import { cargarCompuerta, datosAuditoria, publicar, type GateControlDeps } from './deps';

/**
 * P2-1 Solicitar maniobra.
 * @req RF-06 @req RN-02 @req RN-03 @req RN-04 @req RN-08 @req RN-13
 */
export class SolicitarManiobraService implements SolicitarManiobra {
  constructor(private readonly d: GateControlDeps) {}

  async ejecutar(cmd: SolicitarManiobraCmd, actor: Actor): Promise<Maniobra> {
    exigirPermiso(actor, 'MANIOBRA_SOLICITAR');

    // Idempotencia: un reintento de red con la misma clave devuelve la misma maniobra, no crea otra.
    const previa = await this.d.maniobras.porIdempotencyKey(cmd.idempotencyKey);
    if (previa) return previa;

    const ctx = { actor, accion: 'MANIOBRA_SOLICITAR', entidad: 'Compuerta', entidadId: cmd.compuertaId };
    const maniobra = await ejecutarAuditado(this.d, ctx, async () => {
      const compuerta = await cargarCompuerta(this.d, cmd.compuertaId);

      const activa = await this.d.maniobras.activaDeCompuerta(compuerta.id);
      if (activa) {
        throw new DomainError('MANIOBRA_ACTIVA_EXISTENTE', 'Compuerta ocupada', { maniobraActivaId: activa.id });
      }

      const evacuacionConfirmada = await this.d.evacuacion.confirmadaAguasAbajo(compuerta.embalseId);
      const m = Maniobra.solicitar({
        id: this.d.ids.uuid(),
        compuerta,
        aperturaObjetivoPct: cmd.aperturaObjetivoPct,
        justificacion: cmd.justificacion,
        idempotencyKey: cmd.idempotencyKey,
        solicitante: actor,
        contexto: { evacuacionConfirmada, ahora: this.d.clock.now() },
      });

      await this.d.maniobras.guardar(m);
      await this.d.audit.registrar({
        ...ctx,
        entidad: 'Maniobra',
        entidadId: m.id,
        resultado: 'OK',
        detalle: { ...datosAuditoria(m), evacuacionConfirmada, justificacion: cmd.justificacion },
      });
      return m;
    });

    await publicar(this.d, maniobra);
    return maniobra;
  }
}
