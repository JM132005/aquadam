import { Logger } from '@nestjs/common';
import type { PronosticoPort } from '../../application/ports/out';

/**
 * RF-14 Integración con un servicio externo (Open-Meteo, sin API key).
 * Manejo de fallos documentado en la matriz de riesgos:
 *  - Timeout corto (OPEN_METEO_TIMEOUT_MS): un servicio lento no bloquea el tablero.
 *  - Circuit breaker: tras 3 fallos seguidos, 60 s sin llamar (no se martilla un servicio caído).
 *  - Caché de 30 min: se devuelve el último dato marcado como CACHE.
 *  - Si no hay nada, null: el panel muestra "sin pronóstico", el sistema sigue funcionando.
 */
export class OpenMeteoAdapter implements PronosticoPort {
  private readonly log = new Logger('OpenMeteo');
  private readonly cache = new Map<string, { mm: number; en: number }>();
  private fallosSeguidos = 0;
  private abiertoHasta = 0;

  constructor(private readonly baseUrl: string, private readonly timeoutMs: number) {}

  async precipitacion24hMm(lat: number, lon: number) {
    const clave = `${lat.toFixed(2)},${lon.toFixed(2)}`;
    const enCache = this.cache.get(clave);
    if (enCache && Date.now() - enCache.en < 30 * 60_000) return { mm: enCache.mm, fuente: 'CACHE' as const };

    if (Date.now() < this.abiertoHasta) return enCache ? { mm: enCache.mm, fuente: 'CACHE' as const } : null;

    try {
      const url = `${this.baseUrl}?latitude=${lat}&longitude=${lon}&hourly=precipitation&forecast_days=1&timezone=UTC`;
      const r = await fetch(url, { signal: AbortSignal.timeout(this.timeoutMs) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const body = (await r.json()) as { hourly?: { precipitation?: number[] } };
      const serie = body.hourly?.precipitation;
      if (!Array.isArray(serie)) throw new Error('Respuesta sin hourly.precipitation');
      const mm = Math.round(serie.reduce((a, b) => a + (Number.isFinite(b) ? b : 0), 0) * 10) / 10;
      this.cache.set(clave, { mm, en: Date.now() });
      this.fallosSeguidos = 0;
      return { mm, fuente: 'EN_VIVO' as const };
    } catch (e) {
      this.fallosSeguidos += 1;
      if (this.fallosSeguidos >= 3) {
        this.abiertoHasta = Date.now() + 60_000;
        this.log.warn({ err: (e as Error).message }, 'Circuito abierto 60 s');
      }
      return enCache ? { mm: enCache.mm, fuente: 'CACHE' as const } : null;
    }
  }
}
