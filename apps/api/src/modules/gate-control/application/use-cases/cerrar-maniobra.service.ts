import { exigirPermiso } from '../../../../shared-kernel/application/autorizacion';
import { ejecutarAuditado } from '../../../../shared-kernel/application/ejecutar-auditado';
import type { Actor } from '../../../../shared-kernel/domain/actor';
import { exigirSegregacion } from '../../domain/policies/segregacion.policy';
import type { CerrarManiobra } from '../ports/in';
import { cargarManiobra, datosAuditoria, publicar, type GateControlDeps } from './deps';

/**
 * Rechazar (un segundo ingeniero, RN-06) o cancelar (cualquier ingeniero) una maniobra que aún no se ejecutó.
 * @req RN-06 @req RN-08
 */
export class CerrarManiobraService implements CerrarManiobra {
  constructor(private readonly d: GateControlDeps) {}

  async ejecutar(maniobraId: string, accion: 'RECHAZAR' | 'CANCELAR', motivo: string, actor: Actor) {
    exigirPermiso(actor, accion === 'RECHAZAR' ? 'MANIOBRA_AUTORIZAR' : 'MANIOBRA_CANCELAR');
    const ctx = { actor, accion: `MANIOBRA_${accion}`, entidad: 'Maniobra', entidadId: maniobraId };

    const m = await ejecutarAuditado(this.d, ctx, async () => {
      const m = await cargarManiobra(this.d, maniobraId);
      const ahora = this.d.clock.now();
      if (accion === 'RECHAZAR') {
        exigirSegregacion(m.solicitadaPor.id, actor.id);
        m.rechazar(motivo, ahora);
      } else {
        m.cancelar(motivo, ahora);
      }
      await this.d.maniobras.guardar(m);
      await this.d.audit.registrar({ ...ctx, resultado: 'OK', detalle: { ...datosAuditoria(m), motivo } });
      return m;
    });

    await publicar(this.d, m);
    return m;
  }
}
