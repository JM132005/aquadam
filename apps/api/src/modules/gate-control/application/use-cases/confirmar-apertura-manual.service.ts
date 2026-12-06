import { exigirPermiso } from '../../../../shared-kernel/application/autorizacion';
import { ejecutarAuditado } from '../../../../shared-kernel/application/ejecutar-auditado';
import type { Actor } from '../../../../shared-kernel/domain/actor';
import type { ConfirmarAperturaManual, ConfirmarManualCmd } from '../ports/in';
import { cargarCompuerta, cargarManiobra, datosAuditoria, publicar, type GateControlDeps } from './deps';

/**
 * P3 El operador de campo confirma la apertura manual de respaldo (app móvil).
 * @req RF-06 @req RN-08 @req RNF-12
 */
export class ConfirmarAperturaManualService implements ConfirmarAperturaManual {
  constructor(private readonly d: GateControlDeps) {}

  async ejecutar(cmd: ConfirmarManualCmd, actor: Actor) {
    exigirPermiso(actor, 'MANIOBRA_CONFIRMAR_MANUAL');
    const ctx = { actor, accion: 'MANIOBRA_CONFIRMAR_MANUAL', entidad: 'Maniobra', entidadId: cmd.maniobraId };

    const { m, compuerta } = await ejecutarAuditado(this.d, ctx, async () => {
      const m = await cargarManiobra(this.d, cmd.maniobraId);
      const compuerta = await cargarCompuerta(this.d, m.compuertaId);
      m.confirmarManual(compuerta, actor, cmd.aperturaVerificadaPct, cmd.observaciones, this.d.clock.now());
      await this.d.compuertas.guardar(compuerta);
      await this.d.maniobras.guardar(m);
      await this.d.audit.registrar({
        ...ctx,
        resultado: 'OK',
        detalle: { ...datosAuditoria(m), aperturaVerificadaPct: cmd.aperturaVerificadaPct },
      });
      return { m, compuerta };
    });

    await publicar(this.d, m, compuerta);
    return m;
  }
}
