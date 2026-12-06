import type { DomainEvent } from './domain-event';

/**
 * Raíz de agregado: frontera de consistencia. Acumula eventos de dominio que la capa
 * de aplicación publica después de confirmar la transacción.
 * `version` habilita el bloqueo optimista (RNF-03).
 */
export abstract class AggregateRoot<Id = string> {
  private eventos: DomainEvent[] = [];

  protected constructor(
    public readonly id: Id,
    private _version: number,
  ) {}

  get version(): number {
    return this._version;
  }

  /** Lo llama el repositorio tras guardar con éxito: la versión en memoria sigue a la persistida. */
  versionPersistida(): void {
    this._version += 1;
  }

  protected registrar(evento: DomainEvent): void {
    this.eventos.push(evento);
  }

  /** Devuelve y vacía los eventos pendientes. */
  extraerEventos(): DomainEvent[] {
    const e = this.eventos;
    this.eventos = [];
    return e;
  }
}
