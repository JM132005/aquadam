/**
 * PUERTOS de API de la app móvil (misma arquitectura hexagonal que la web, apps/web/src/app/core/ports.ts).
 *
 * Las páginas de `features/` dependen SOLO de estas clases abstractas (y de dispositivo.ports.ts).
 * `infrastructure/` aporta los adaptadores intercambiables:
 *   - http/  → API real (NestJS)
 *   - mock/  → demostración en memoria: el semáforo se calcula con el dominio de la API (ADR-06)
 * La elección se hace en un solo lugar: infrastructure/providers.ts.
 *
 * Clases abstractas (y no interfaces): sirven a la vez de contrato y de token de inyección.
 * Los métodos devuelven Promise: el contrato no depende de RxJS ni de HttpClient.
 *
 * CiudadanoPort (M1/M2) y OperadorPort (M3) se agregan en sus incrementos, con sus endpoints.
 */
import type { SemaforoPublicoDto, SesionDto, ZonaRiesgoDto } from '@aquadam/contracts';

/**
 * Sesión en el teléfono: un teléfono no tiene cookie httpOnly, así que el refresh token llega en el
 * cuerpo (cabecera `X-Cliente: movil`, endpoint A1 del plan) y se guarda en AlmacenSeguroPort.
 * Mientras la API no implemente A1 (M1), `refreshToken` puede venir vacío: la sesión dura lo que el
 * access token y no se restaura al reabrir la app.
 */
export interface SesionMovil extends SesionDto {
  refreshToken: string | null;
}

export abstract class AuthPort {
  abstract login(email: string, password: string): Promise<SesionMovil>;
  /** Renueva la sesión; el refresh token es de un solo uso (rotación): guardar el nuevo. */
  abstract refrescar(refreshToken: string): Promise<SesionMovil>;
  abstract logout(refreshToken: string | null): Promise<void>;
}

export type ZonaPublica = Omit<ZonaRiesgoDto, 'suscritos'>;

export abstract class PublicoPort {
  abstract semaforo(): Promise<SemaforoPublicoDto[]>;
  abstract zonas(): Promise<ZonaPublica[]>;
}
