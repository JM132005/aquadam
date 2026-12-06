import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import type { Permiso, UsuarioActualDto } from '@aquadam/contracts';
import { AuthPort, type SesionMovil } from './ports';
import { AlmacenSeguroPort } from './dispositivo.ports';

/** Clave del refresh token en el almacenamiento seguro del teléfono. */
export const CLAVE_REFRESH = 'aquadam.refresh';

/**
 * Estado de sesión en el teléfono (RF-01). Misma idea que la web, sin cookie httpOnly:
 *  - El access token vive SOLO en memoria (signal): nunca se escribe en disco.
 *  - El refresh token se guarda en AlmacenSeguroPort (Keystore en Android) y rota en cada renovación.
 *  - Se renueva 60 s antes de que expire el access token.
 *  - Si la renovación falla, se borra el refresh guardado: un token rechazado no se reintenta.
 *  - Los permisos solo MUESTRAN u OCULTAN opciones; la autorización real la decide la API (14.6).
 */
@Injectable({ providedIn: 'root' })
export class SesionStore {
  private readonly auth = inject(AuthPort);
  private readonly almacen = inject(AlmacenSeguroPort);
  private readonly router = inject(Router);

  private readonly _token = signal<string | null>(null);
  private readonly _usuario = signal<UsuarioActualDto | null>(null);
  private temporizador: ReturnType<typeof setTimeout> | null = null;

  readonly token = this._token.asReadonly();
  readonly usuario = this._usuario.asReadonly();
  readonly autenticado = computed(() => this._usuario() !== null);
  readonly permisos = computed(() => new Set<Permiso>(this._usuario()?.permisos ?? []));

  tiene(...permisos: Permiso[]): boolean {
    const p = this.permisos();
    return permisos.every((x) => p.has(x));
  }

  async iniciar(email: string, password: string): Promise<void> {
    await this.aplicar(await this.auth.login(email, password));
  }

  /** Al abrir la app: si hay un refresh guardado y la API lo acepta, recupera la sesión sin contraseña. */
  async restaurar(): Promise<boolean> {
    const refresh = await this.almacen.leer(CLAVE_REFRESH);
    if (!refresh) return false;
    try {
      await this.aplicar(await this.auth.refrescar(refresh));
      return true;
    } catch {
      await this.almacen.borrar(CLAVE_REFRESH);
      this.limpiar();
      return false;
    }
  }

  async cerrar(motivo: 'usuario' | 'expirada' = 'usuario'): Promise<void> {
    const refresh = await this.almacen.leer(CLAVE_REFRESH);
    try {
      if (motivo === 'usuario' && this._token()) await this.auth.logout(refresh);
    } catch {
      /* cerrar sesión en el teléfono no depende de que la API responda */
    } finally {
      await this.almacen.borrar(CLAVE_REFRESH);
      this.limpiar();
      await this.router.navigate(['/acceso'], { queryParams: motivo === 'expirada' ? { motivo } : {} });
    }
  }

  limpiar(): void {
    if (this.temporizador) clearTimeout(this.temporizador);
    this.temporizador = null;
    this._token.set(null);
    this._usuario.set(null);
  }

  private async aplicar(s: SesionMovil): Promise<void> {
    if (s.refreshToken) await this.almacen.guardar(CLAVE_REFRESH, s.refreshToken);
    this._token.set(s.accessToken);
    this._usuario.set(s.usuario);
    if (this.temporizador) clearTimeout(this.temporizador);
    const ms = Math.max(5_000, new Date(s.expiraEn).getTime() - Date.now() - 60_000);
    this.temporizador = setTimeout(() => {
      void this.restaurar().then((ok) => {
        if (!ok) void this.cerrar('expirada');
      });
    }, ms);
  }
}
