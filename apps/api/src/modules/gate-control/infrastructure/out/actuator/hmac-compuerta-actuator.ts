import { createHmac } from 'node:crypto';
import type { CompuertaActuatorPort } from '../../../application/ports/out';

/**
 * Adaptador del canal de mando hacia la compuerta (en este proyecto, apps/simulator).
 * - Firma HMAC-SHA256 de cada orden (el actuador rechaza órdenes no firmadas: RSK de suplantación).
 * - Timeout corto: si el actuador no ACEPTA la orden en 3 s, se lanza error y el caso de uso pasa a manual.
 * - No reintenta: reenviar una orden sobre un activo físico sin saber si la primera llegó es peligroso.
 */
export class HmacCompuertaActuator implements CompuertaActuatorPort {
  constructor(
    private readonly baseUrl: string,
    private readonly secreto: string,
    private readonly timeoutMs = 3000,
  ) {}

  async enviarOrden(orden: { maniobraId: string; compuertaId: string; compuertaCodigo: string; aperturaPct: number }) {
    const cuerpo = JSON.stringify(orden);
    const ts = Date.now();
    const firma = createHmac('sha256', this.secreto).update(`${ts}.${cuerpo}`).digest('hex');
    const r = await fetch(`${this.baseUrl}/ordenes`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-device-id': 'aquadam-api',
        'x-timestamp': String(ts),
        'x-signature': firma,
      },
      body: cuerpo,
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (r.status !== 202) throw new Error(`Actuador respondió HTTP ${r.status}`);
  }
}
