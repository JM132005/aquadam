/**
 * Adaptadores HTTP: implementan los puertos contra la API real.
 * Única capa de la app que conoce HttpClient y las rutas de la API.
 */
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom, type Observable } from 'rxjs';
import type { SemaforoPublicoDto, SesionDto } from '@aquadam/contracts';
import { environment } from '../../../environments/environment';
import { AuthPort, PublicoPort, type SesionMovil, type ZonaPublica } from '../../core/ports';

const API = environment.apiUrl;
const p = <T>(o: Observable<T>) => firstValueFrom(o);

/** Respuesta de /auth con `X-Cliente: movil` (A1): el refresh viene en el cuerpo. Hasta M1 puede faltar. */
type SesionRespuesta = SesionDto & { refreshToken?: string };
const comoSesionMovil = (s: SesionRespuesta): SesionMovil => ({ ...s, refreshToken: s.refreshToken ?? null });

@Injectable()
export class HttpAuthAdapter extends AuthPort {
  private readonly http = inject(HttpClient);
  async login(email: string, password: string) {
    return comoSesionMovil(await p(this.http.post<SesionRespuesta>(`${API}/auth/login`, { email, password })));
  }
  async refrescar(refreshToken: string) {
    return comoSesionMovil(await p(this.http.post<SesionRespuesta>(`${API}/auth/refresh`, { refreshToken })));
  }
  async logout(refreshToken: string | null) {
    await p(this.http.post<void>(`${API}/auth/logout`, refreshToken ? { refreshToken } : {}));
  }
}

@Injectable()
export class HttpPublicoAdapter extends PublicoPort {
  private readonly http = inject(HttpClient);
  semaforo() {
    return p(this.http.get<SemaforoPublicoDto[]>(`${API}/publico/semaforo`));
  }
  zonas() {
    return p(this.http.get<ZonaPublica[]>(`${API}/publico/zonas`));
  }
}
