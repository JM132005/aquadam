import { actorSistema } from '../../../../shared-kernel/domain/actor';
import type { VigilarManiobras } from '../ports/in';
import { datosAuditoria, publicar, type GateControlDeps } from './deps';

/**
 * Watchdog (RN-14 / RNF-12): toda maniobra EN_EJECUCION sin ACK durante `ackTimeoutSeg`
 * pasa a REQUIERE_MANUAL y se emite AperturaManualRequerida (→ aviso al operador de campo).
 * Lo invoca un job cada 5 s (infrastructure/in/jobs). Cada maniobra se procesa en su propia transacción:
 * el fallo de una no bloquea a las demás.
 */
export class VigilarManiobrasService implements VigilarManiobras {
  private readonly actor = actorSistema('watchdog-maniobras', ['MANIOBRA_ACK']);

  constructor(private readonly d: GateControlDeps) {}

  async ejecutar() {
    const ahora = this.d.clock.now();
    const limite = new Date(ahora.getTime() - this.d.config.ackTimeoutSeg * 1000);
    const candidatas = await this.d.maniobras.enEjecucionIniciadasAntesDe(limite);
    const pasadas: string[] = [];

    for (const candidata of candidatas) {
      try {
        const m = await this.d.uow.run(async () => {
          const m = await this.d.maniobras.porId(candidata.id);
          if (!m || !m.sinAckDesdeHace(ahora, this.d.config.ackTimeoutSeg)) return null; // ya llegó el ACK
          m.marcarRequiereManual(`Sin confirmación del actuador en ${this.d.config.ackTimeoutSeg} s`, ahora);
          await this.d.maniobras.guardar(m);
          await this.d.audit.registrar({
            actor: this.actor,
            accion: 'MANIOBRA_TIMEOUT_ACK',
            entidad: 'Maniobra',
            entidadId: m.id,
            resultado: 'ERROR',
            detalle: datosAuditoria(m),
          });
          return m;
        });
        if (m) {
          pasadas.push(m.id);
          await publicar(this.d, m);
        }
      } catch {
        // Conflicto de concurrencia (llegó el ACK justo ahora): se reintenta en el siguiente ciclo.
      }
    }
    return { revisadas: candidatas.length, pasadasAManual: pasadas };
  }
}
