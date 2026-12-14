import { HttpClient, type HttpInterceptorFn } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { SesionDto } from '@aquadam/contracts';
import { AuthPort, CONFIG_CONSOLA, ErrorApp, esUrlDeApi } from '@aquadam/consola';
import { AlmacenSeguroPort } from '../../core/dispositivo.ports';

/** Clave del refresh token en el almacenamiento seguro del teléfono. */
export const CLAVE_REFRESH = 'aquadam.refresh';

/** Respuesta de /auth con `X-Cliente: movil` (A1, plan móvil): el refresh viene en el cuerpo. */
type SesionMovilDto = SesionDto & { refreshToken?: string };

/**
 * AuthPort de la consola para el TELÉFONO (ADR-09, punto 4): la web guarda el refresh en una cookie httpOnly;
 * un teléfono no tiene esa cookie, así que el refresh llega en el cuerpo y se guarda en AlmacenSeguroPort
 * (Keystore en Android). El access token sigue solo en memoria (SesionStore de la consola).
 *  - Rota: cada renovación guarda el refresh nuevo.
 *  - Si la API lo rechaza, se borra: un token rechazado no se reintenta.
 *  - Cerrar sesión borra el refresh del teléfono aunque la API no responda.
 * La API entrega el refresh en el cuerpo cuando la petición trae `X-Cliente: movil` (A1, RNF-09): la sesión se renueva sola.
 */
@Injectable()
export class HttpAuthMovilAdapter extends AuthPort {
  private readonly http = inject(HttpClient);
  private readonly almacen = inject(AlmacenSeguroPort);
  private readonly api = inject(CONFIG_CONSOLA).apiUrl;

  async login(email: string, password: string): Promise<SesionDto> {
    return this.guardar(await firstValueFrom(this.http.post<SesionMovilDto>(`${this.api}/auth/login`, { email, password })));
  }

  async refrescar(): Promise<SesionDto> {
    const refreshToken = await this.almacen.leer(CLAVE_REFRESH);
    if (!refreshToken) throw ErrorApp.desdeCodigo('NO_AUTENTICADO');
    try {
      return await this.guardar(await firstValueFrom(this.http.post<SesionMovilDto>(`${this.api}/auth/refresh`, { refreshToken })));
    } catch (e) {
      await this.almacen.borrar(CLAVE_REFRESH);
      throw e;
    }
  }

  async logout(): Promise<void> {
    const refreshToken = await this.almacen.leer(CLAVE_REFRESH);
    try {
      await firstValueFrom(this.http.post<void>(`${this.api}/auth/logout`, refreshToken ? { refreshToken } : {}));
    } finally {
      await this.almacen.borrar(CLAVE_REFRESH);
    }
  }

  private async guardar({ refreshToken, ...sesion }: SesionMovilDto): Promise<SesionDto> {
    if (refreshToken) await this.almacen.guardar(CLAVE_REFRESH, refreshToken);
    return sesion;
  }
}

/** El teléfono se identifica ante la API para recibir el refresh en el cuerpo (A1). Sirve con URL relativa o absoluta (RNF-10). */
export const clienteMovilInterceptor: HttpInterceptorFn = (req, next) =>
  esUrlDeApi(req.url, inject(CONFIG_CONSOLA).apiUrl) ? next(req.clone({ setHeaders: { 'X-Cliente': 'movil' } })) : next(req);
