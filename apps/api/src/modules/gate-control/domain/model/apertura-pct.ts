import { DomainError } from '../../../../shared-kernel/domain/domain-error';

/**
 * Value Object: porcentaje de apertura de una compuerta.
 * @req RN-01 — entero en [0, 100]. Es imposible construir un valor inválido.
 */
export class AperturaPct {
  private constructor(public readonly valor: number) {}

  static de(valor: number): AperturaPct {
    if (!Number.isInteger(valor) || valor < 0 || valor > 100) {
      throw new DomainError('APERTURA_FUERA_DE_RANGO', `Apertura inválida: ${valor}`, { valor });
    }
    return new AperturaPct(valor);
  }

  supera(limitePct: number): boolean {
    return this.valor > limitePct;
  }

  distanciaA(otra: AperturaPct): number {
    return Math.abs(this.valor - otra.valor);
  }

  igualA(otra: AperturaPct): boolean {
    return this.valor === otra.valor;
  }
}
