import type { Provider } from '@angular/core';
import { environment } from '../../environments/environment';
import {
  AlertasPort,
  AuditoriaPort,
  AuthPort,
  CompuertasPort,
  HidrologiaPort,
  IndicadoresPort,
  ManiobrasPort,
  PublicoPort,
  TiempoRealPort,
  UsuariosPort,
} from '../core/ports';
import * as H from './http/http.adapters';
import { SocketTiempoRealAdapter } from './http/socket-tiempo-real.adapter';
import * as M from './mock/mock.adapters';

/**
 * ÚNICO punto donde se decide qué adaptador implementa cada puerto (raíz de composición del cliente).
 * Cambiar de backend real a demo es cambiar `environment.adaptadores`, sin tocar un solo componente.
 */
export function proveerAdaptadores(): Provider[] {
  if (environment.adaptadores === 'mock') {
    return [
      { provide: AuthPort, useClass: M.MockAuthAdapter },
      { provide: PublicoPort, useClass: M.MockPublicoAdapter },
      { provide: HidrologiaPort, useClass: M.MockHidrologiaAdapter },
      { provide: CompuertasPort, useClass: M.MockCompuertasAdapter },
      { provide: ManiobrasPort, useClass: M.MockManiobrasAdapter },
      { provide: AlertasPort, useClass: M.MockAlertasAdapter },
      { provide: UsuariosPort, useClass: M.MockUsuariosAdapter },
      { provide: AuditoriaPort, useClass: M.MockAuditoriaAdapter },
      { provide: IndicadoresPort, useClass: M.MockIndicadoresAdapter },
      { provide: TiempoRealPort, useClass: M.MockTiempoRealAdapter },
    ];
  }
  return [
    { provide: AuthPort, useClass: H.HttpAuthAdapter },
    { provide: PublicoPort, useClass: H.HttpPublicoAdapter },
    { provide: HidrologiaPort, useClass: H.HttpHidrologiaAdapter },
    { provide: CompuertasPort, useClass: H.HttpCompuertasAdapter },
    { provide: ManiobrasPort, useClass: H.HttpManiobrasAdapter },
    { provide: AlertasPort, useClass: H.HttpAlertasAdapter },
    { provide: UsuariosPort, useClass: H.HttpUsuariosAdapter },
    { provide: AuditoriaPort, useClass: H.HttpAuditoriaAdapter },
    { provide: IndicadoresPort, useClass: H.HttpIndicadoresAdapter },
    { provide: TiempoRealPort, useClass: SocketTiempoRealAdapter },
  ];
}
