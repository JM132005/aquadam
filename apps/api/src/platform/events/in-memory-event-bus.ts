import { Logger } from '@nestjs/common';
import type { DomainEvent } from '../../shared-kernel/domain/domain-event';
import type { EventBusPort } from '../../shared-kernel/application/ports';

type Suscriptor = (e: DomainEvent) => Promise<void> | void;

/**
 * Bus de eventos en proceso. Los casos de uso publican DESPUÉS de confirmar la transacción,
 * así ningún suscriptor reacciona a un cambio que luego se revirtió.
 * Un suscriptor que falla no afecta a los demás ni al caso de uso (se registra en el log).
 */
export class InMemoryEventBus implements EventBusPort {
  private readonly log = new Logger('EventBus');
  private readonly suscriptores = new Map<string, Suscriptor[]>();

  on(tipo: string | '*', fn: Suscriptor): void {
    const lista = this.suscriptores.get(tipo) ?? [];
    lista.push(fn);
    this.suscriptores.set(tipo, lista);
  }

  async publish(eventos: DomainEvent[]): Promise<void> {
    for (const e of eventos) {
      const handlers = [...(this.suscriptores.get(e.tipo) ?? []), ...(this.suscriptores.get('*') ?? [])];
      for (const h of handlers) {
        try {
          await h(e);
        } catch (err) {
          this.log.error({ evento: e.tipo, agregado: e.agregadoId, err: (err as Error).message }, 'Suscriptor falló');
        }
      }
    }
  }
}
