import { AggregateRoot } from '../../../../shared-kernel/domain/aggregate-root';
import { DomainError } from '../../../../shared-kernel/domain/domain-error';
import { AperturaPct } from './apertura-pct';

export type EstadoCompuerta = 'OPERATIVA' | 'EN_MANIOBRA' | 'FUERA_SERVICIO';

export interface CompuertaProps {
  id: string;
  codigo: string;
  embalseId: string;
  apertura: AperturaPct;
  estado: EstadoCompuerta;
  anchoM: number;
  alturaMaxM: number;
  cotaUmbralM: number;
  coefDescarga: number;
  version: number;
}

/**
 * Agregado Compuerta: el activo físico. Su apertura solo cambia cuando una maniobra
 * se confirma (por ACK del actuador o por el operador en campo).
 */
export class Compuerta extends AggregateRoot {
  private props: CompuertaProps;

  private constructor(props: CompuertaProps) {
    super(props.id, props.version);
    this.props = props;
  }

  static reconstituir(props: CompuertaProps): Compuerta {
    return new Compuerta(props);
  }

  get codigo() { return this.props.codigo; }
  get embalseId() { return this.props.embalseId; }
  get apertura() { return this.props.apertura; }
  get estado() { return this.props.estado; }
  get geometria() {
    const { anchoM, alturaMaxM, cotaUmbralM, coefDescarga } = this.props;
    return { anchoM, alturaMaxM, cotaUmbralM, coefDescarga };
  }

  /** @req RN-13 — una compuerta fuera de servicio no admite maniobras remotas. */
  exigirDisponibleParaManiobra(): void {
    if (this.props.estado === 'FUERA_SERVICIO') {
      throw new DomainError('COMPUERTA_FUERA_DE_SERVICIO', `Compuerta ${this.codigo} fuera de servicio`, {
        compuertaId: this.id,
      });
    }
  }

  reservarParaManiobra(ahora: Date): void {
    this.exigirDisponibleParaManiobra();
    this.props.estado = 'EN_MANIOBRA';
    this.emitir(ahora);
  }

  aplicarApertura(nueva: AperturaPct, ahora: Date): void {
    this.props.apertura = nueva;
    this.props.estado = 'OPERATIVA';
    this.emitir(ahora);
  }

  snapshot(): Readonly<CompuertaProps> {
    return { ...this.props };
  }

  private emitir(ahora: Date) {
    this.registrar({
      tipo: 'CompuertaActualizada',
      agregadoId: this.id,
      ocurridoEn: ahora,
      datos: { aperturaPct: this.props.apertura.valor, estado: this.props.estado, codigo: this.props.codigo },
    });
  }
}
