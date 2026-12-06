import { exigirPermiso } from '../../../../shared-kernel/application/autorizacion';
import { ejecutarAuditado } from '../../../../shared-kernel/application/ejecutar-auditado';
import type { Actor } from '../../../../shared-kernel/domain/actor';
import type { SimularManiobra } from '../ports/in';
import { cargarCompuerta, cargarManiobra, publicar, type GateControlDeps } from './deps';

/**
 * P2-2 / P5 Simular la maniobra antes de autorizarla.
 * @req RN-05 @req RN-08
 */
export class SimularManiobraService implements SimularManiobra {
  constructor(private readonly d: GateControlDeps) {}

  async ejecutar(maniobraId: string, actor: Actor) {
    exigirPermiso(actor, 'MANIOBRA_SIMULAR');
    const ctx = { actor, accion: 'MANIOBRA_SIMULAR', entidad: 'Maniobra', entidadId: maniobraId };

    // La simulación es un cálculo (puede tardar); se hace FUERA de la transacción.
    const previa = await cargarManiobra(this.d, maniobraId);
    const compuerta = await cargarCompuerta(this.d, previa.compuertaId);
    const simulacion = await this.d.simulacion.simular(compuerta, previa.aperturaObjetivo.valor);

    const maniobra = await ejecutarAuditado(this.d, ctx, async () => {
      const m = await cargarManiobra(this.d, maniobraId); // releer dentro de la transacción
      m.registrarSimulacion(simulacion.caudalM3s, this.d.clock.now());
      await this.d.maniobras.guardar(m);
      await this.d.audit.registrar({ ...ctx, resultado: 'OK', detalle: { caudalM3s: simulacion.caudalM3s } });
      return m;
    });

    await publicar(this.d, maniobra);
    return { maniobra, simulacion };
  }
}
