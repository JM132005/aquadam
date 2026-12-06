import { DomainError } from '../../../../shared-kernel/domain/domain-error';
import type { AperturaPct } from '../model/apertura-pct';
import { REGLAS_MANIOBRA } from '../model/reglas';

/**
 * @req RN-04
 * Una maniobra no puede variar la apertura más de PASO_MAXIMO_PCT puntos.
 * Evita ondas de crecida bruscas aguas abajo: aperturas grandes se hacen en pasos.
 */
export function exigirPasoMaximo(actual: AperturaPct, objetivo: AperturaPct): void {
  if (objetivo.igualA(actual)) {
    throw new DomainError('SIN_CAMBIO_DE_APERTURA', 'Objetivo igual a la apertura actual', { pct: actual.valor });
  }
  const paso = actual.distanciaA(objetivo);
  if (paso > REGLAS_MANIOBRA.PASO_MAXIMO_PCT) {
    throw new DomainError('PASO_MAXIMO_EXCEDIDO', `Paso de ${paso} puntos`, {
      pasoPct: paso,
      maximoPct: REGLAS_MANIOBRA.PASO_MAXIMO_PCT,
    });
  }
}
