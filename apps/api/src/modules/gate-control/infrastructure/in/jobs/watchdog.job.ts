import { Inject, Injectable, Logger } from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { VIGILAR_MANIOBRAS, type VigilarManiobras } from '../../../application/ports/in';

/** Adaptador de ENTRADA temporal: dispara el watchdog de maniobras cada 5 s (RN-14). */
@Injectable()
export class WatchdogJob {
  private readonly log = new Logger('WatchdogManiobras');
  private corriendo = false;

  constructor(@Inject(VIGILAR_MANIOBRAS) private readonly vigilar: VigilarManiobras) {}

  @Interval(5000)
  async tick() {
    if (this.corriendo) return; // sin solapamiento si un ciclo tarda más de 5 s
    this.corriendo = true;
    try {
      const r = await this.vigilar.ejecutar();
      if (r.pasadasAManual.length) this.log.warn({ maniobras: r.pasadasAManual }, 'Maniobras pasadas a apertura manual');
    } catch (e) {
      this.log.error({ err: (e as Error).message }, 'Watchdog falló');
    } finally {
      this.corriendo = false;
    }
  }
}
