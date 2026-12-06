import { DomainError } from '../../../../shared-kernel/domain/domain-error';
import type { AperturaPct } from '../model/apertura-pct';
import { REGLAS_MANIOBRA } from '../model/reglas';

/**
 * @req RN-02 @req REQ-C01
 * Invariante: aperturaObjetivo > 40 %  ⇒  evacuacionConfirmada.
 *
 * Se evalúa en TRES momentos (solicitar, autorizar, ejecutar) porque el estado de la evacuación
 * puede cambiar entre uno y otro (por ejemplo, una alerta cancelada). Verificar solo al solicitar
 * dejaría una ventana de tiempo (TOCTOU) en la que la invariante podría violarse.
 */
export function exigirEvacuacionSiSuperaLimite(objetivo: AperturaPct, evacuacionConfirmada: boolean): void {
  const limite = REGLAS_MANIOBRA.LIMITE_APERTURA_SIN_EVACUACION_PCT;
  if (objetivo.supera(limite) && !evacuacionConfirmada) {
    throw new DomainError(
      'APERTURA_EXCEDE_LIMITE_SIN_EVACUACION',
      `Objetivo ${objetivo.valor}% > ${limite}% sin evacuación confirmada`,
      { objetivoPct: objetivo.valor, limitePct: limite },
    );
  }
}
