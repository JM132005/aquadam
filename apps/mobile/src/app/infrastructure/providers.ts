import type { Provider } from '@angular/core';
import { environment } from '../../environments/environment';
import { AuthPort, PublicoPort } from '../core/ports';
import {
  AlmacenLocalPort,
  AlmacenSeguroPort,
  CamaraPort,
  ConectividadPort,
  NotificacionesPort,
  UbicacionPort,
} from '../core/dispositivo.ports';
import * as H from './http/http.adapters';
import * as M from './mock/mock.adapters';
import * as D from './mock/dispositivo.mock';

/**
 * ÚNICO punto donde se decide qué adaptador implementa cada puerto (raíz de composición), como en la web.
 * Cambiar de API real a demo es cambiar `environment.adaptadores`, sin tocar una sola página.
 *
 * Puertos del teléfono: en M0 son siempre simulados (navegador). Los adaptadores de Capacitor
 * (infrastructure/capacitor/) se agregan en el incremento que usa cada capacidad (M1–M3).
 */
export function proveerAdaptadores(): Provider[] {
  const dispositivo: Provider[] = [
    { provide: UbicacionPort, useClass: D.UbicacionSimulada },
    { provide: CamaraPort, useClass: D.CamaraSimulada },
    { provide: NotificacionesPort, useClass: D.NotificacionesSimuladas },
    { provide: AlmacenSeguroPort, useClass: D.AlmacenEnMemoria },
    { provide: AlmacenLocalPort, useClass: D.AlmacenEnMemoria },
    { provide: ConectividadPort, useClass: D.ConectividadNavegador },
  ];
  if (environment.adaptadores === 'mock') {
    return [{ provide: AuthPort, useClass: M.MockAuthAdapter }, { provide: PublicoPort, useClass: M.MockPublicoAdapter }, ...dispositivo];
  }
  return [{ provide: AuthPort, useClass: H.HttpAuthAdapter }, { provide: PublicoPort, useClass: H.HttpPublicoAdapter }, ...dispositivo];
}
