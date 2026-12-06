import { exigirPermiso } from '../../../../shared-kernel/application/autorizacion';
import type { Actor } from '../../../../shared-kernel/domain/actor';
import type { ConfirmarEjecucion, ConfirmarEjecucionCmd } from '../ports/in';
import { cargarCompuerta, cargarManiobra, datosAuditoria, publicar, type GateControlDeps } from './deps';

/**
 * P2-5 ACK del actuador (adaptador de entrada firmado con HMAC).
 * Un ACK tardío (la maniobra ya pasó a manual por timeout) NO revierte el estado: se audita y se ignora,
 * porque el operador puede estar actuando en campo. Así se evita un estado contradictorio.
 * @req RN-14 @req RN-08
 */
export class ConfirmarEjecucionService implements ConfirmarEjecucion {
  constructor(private readonly d: GateControlDeps) {}

  async ejecutar(cmd: ConfirmarEjecucionCmd, actor: Actor) {
    exigirPermiso(actor, 'MANIOBRA_ACK');
    const base = { actor, entidad: 'Maniobra', entidadId: cmd.maniobraId };

    const resultado = await this.d.uow.run(async () => {
      const m = await cargarManiobra(this.d, cmd.maniobraId);
      const compuerta = await cargarCompuerta(this.d, m.compuertaId);
      const ahora = this.d.clock.now();

      if (m.estado !== 'EN_EJECUCION') {
        await this.d.audit.registrar({
          ...base,
          accion: 'MANIOBRA_ACK_TARDIO',
          resultado: 'DENEGADO',
          detalle: { estadoActual: m.estado, exito: cmd.exito, aperturaReportadaPct: cmd.aperturaReportadaPct },
        });
        return { m, compuerta };
      }

      if (cmd.exito) m.confirmarEjecucion(compuerta, cmd.aperturaReportadaPct, ahora);
      else m.marcarRequiereManual(`Actuador reportó fallo: ${cmd.mensaje ?? 'sin detalle'}`.slice(0, 300), ahora);

      await this.d.compuertas.guardar(compuerta);
      await this.d.maniobras.guardar(m);
      const ejecutada = m.snapshot().estado === 'EJECUTADA';
      await this.d.audit.registrar({
        ...base,
        accion: ejecutada ? 'MANIOBRA_EJECUTADA' : 'MANIOBRA_REQUIERE_MANUAL',
        resultado: ejecutada ? 'OK' : 'ERROR',
        detalle: { ...datosAuditoria(m), aperturaReportadaPct: cmd.aperturaReportadaPct },
      });
      return { m, compuerta };
    });

    await publicar(this.d, resultado.m, resultado.compuerta);
    return resultado.m;
  }
}
