import type { ClockPort } from '../../../shared-kernel/application/ports';
import { DomainError } from '../../../shared-kernel/domain/domain-error';
import { caudalCompuerta, propagar } from '../domain/hidraulica';
import type { ResultadoDescarga, SimularDescarga, SimularDescargaCmd } from './ports/in';
import type { NivelEmbalsePort, ZonasAguasAbajoPort } from './ports/out';

/** P5 Simulación de caudales. @req RF-04 @req RN-05 */
export class SimularDescargaService implements SimularDescarga {
  constructor(
    private readonly nivel: NivelEmbalsePort,
    private readonly zonas: ZonasAguasAbajoPort,
    private readonly clock: ClockPort,
  ) {}

  async ejecutar(cmd: SimularDescargaCmd): Promise<ResultadoDescarga> {
    const nivelM = cmd.nivelEmbalseM ?? (await this.nivel.nivelActualM(cmd.embalseId));
    if (nivelM === null) {
      throw new DomainError('SIN_DATOS_NIVEL', 'Sin nivel válido del embalse: no se puede simular', { embalseId: cmd.embalseId });
    }
    const r = caudalCompuerta(cmd.geometria, cmd.aperturaPct, nivelM);
    const zonas = await this.zonas.deEmbalse(cmd.embalseId);
    return {
      compuertaId: cmd.compuertaId,
      aperturaPct: cmd.aperturaPct,
      nivelEmbalseM: nivelM,
      caudalM3s: r.caudalM3s,
      velocidadMs: r.velocidadMs,
      regimen: r.regimen,
      zonasAfectadas: propagar(r.caudalM3s, zonas),
      curva: Array.from({ length: 21 }, (_, i) => i * 5).map((p) => ({
        aperturaPct: p,
        caudalM3s: caudalCompuerta(cmd.geometria, p, nivelM).caudalM3s,
      })),
      calculadaEn: this.clock.now().toISOString(),
    };
  }
}
