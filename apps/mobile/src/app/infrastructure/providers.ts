import type { Provider } from '@angular/core';
import { AuthPort, proveerConsola, type ConfigConsola } from '@aquadam/consola';
import {
  AlmacenLocalPort,
  AlmacenSeguroPort,
  CamaraPort,
  ConectividadPort,
  NotificacionesPort,
  UbicacionPort,
} from '../core/dispositivo.ports';
import { HttpAuthMovilAdapter } from './http/auth-movil.adapter';
import * as D from './mock/dispositivo.mock';

/**
 * ÚNICO punto donde la app móvil elige adaptadores (raíz de composición).
 *  - Consola: los MISMOS adaptadores que la web (proveerConsola, ADR-09), salvo AuthPort con la API real,
 *    que en el teléfono guarda el refresh en el almacenamiento seguro.
 *  - Teléfono: en M1 siempre simulados (navegador). Los adaptadores de Capacitor (infrastructure/capacitor/)
 *    llegan con el incremento que usa cada capacidad (M2–M4).
 */
export function proveerAdaptadores(config: ConfigConsola): Provider[] {
  return [
    ...proveerConsola(config),
    ...(config.adaptadores === 'http' ? [{ provide: AuthPort, useClass: HttpAuthMovilAdapter }] : []),
    { provide: UbicacionPort, useClass: D.UbicacionSimulada },
    { provide: CamaraPort, useClass: D.CamaraSimulada },
    { provide: NotificacionesPort, useClass: D.NotificacionesSimuladas },
    { provide: AlmacenSeguroPort, useClass: D.AlmacenEnMemoria },
    { provide: AlmacenLocalPort, useClass: D.AlmacenEnMemoria },
    { provide: ConectividadPort, useClass: D.ConectividadNavegador },
  ];
}
