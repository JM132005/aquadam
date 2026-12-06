/**
 * Adaptadores de DEMOSTRACIÓN: la app funciona en el navegador sin API.
 * El semáforo NO se reimplementa: se calcula con las funciones puras del dominio de la API (ADR-06, regla 3).
 */
import { Injectable } from '@angular/core';
import { PERMISOS_POR_ROL, type SemaforoPublicoDto } from '@aquadam/contracts';
import { calcularSemaforo, mensajePublico } from '@dominio/hydrology/domain/hidrologia';
import { environment } from '../../../environments/environment';
import { ErrorApp } from '../../core/errores';
import { AuthPort, PublicoPort, type SesionMovil, type ZonaPublica } from '../../core/ports';
import { EMBALSES_DEMO, ZONAS_DEMO, type EmbalseDemo } from './datos-demo';

/** Duración del access token simulado (la API usa 15 min). */
export const DURACION_ACCESS_MS = 15 * 60_000;

const aleatorio = () => crypto.randomUUID().replaceAll('-', '');

/**
 * Login con los usuarios demo del ambiente. Simula la rotación del refresh token (RF-01):
 * cada renovación entrega uno nuevo y el anterior deja de servir.
 */
@Injectable()
export class MockAuthAdapter extends AuthPort {
  /** refresh token vigente → correo del usuario. */
  private readonly refrescos = new Map<string, string>();

  async login(email: string, password: string): Promise<SesionMovil> {
    const demo = environment.demo;
    const u = demo?.usuarios.find((x) => x.email === email.trim().toLowerCase());
    // Mensaje único: no revela si el correo existe (igual que la API).
    if (!demo || !u || password !== demo.clave) throw ErrorApp.desdeCodigo('CREDENCIALES_INVALIDAS');
    return this.emitir(u.email);
  }

  async refrescar(refreshToken: string): Promise<SesionMovil> {
    const email = this.refrescos.get(refreshToken);
    if (!email) throw ErrorApp.desdeCodigo('NO_AUTENTICADO');
    this.refrescos.delete(refreshToken);
    return this.emitir(email);
  }

  async logout(refreshToken: string | null): Promise<void> {
    if (refreshToken) this.refrescos.delete(refreshToken);
  }

  private emitir(email: string): SesionMovil {
    const u = environment.demo!.usuarios.find((x) => x.email === email)!;
    const refreshToken = aleatorio();
    this.refrescos.set(refreshToken, email);
    return {
      accessToken: `demo.${aleatorio()}`,
      expiraEn: new Date(Date.now() + DURACION_ACCESS_MS).toISOString(),
      refreshToken,
      usuario: { id: `demo-${u.rol.toLowerCase()}`, nombre: u.nombre, email: u.email, rol: u.rol, permisos: [...PERMISOS_POR_ROL[u.rol]] },
    };
  }
}

/** Porcentaje de llenado entre el nivel mínimo de operación y la coronación (misma fórmula que la web). */
export function porcentajeLlenado(nivelM: number | null, e: Pick<EmbalseDemo, 'nivelMinOperacionM' | 'cotaCoronacionM'>): number | null {
  if (nivelM === null) return null;
  return Math.round(((nivelM - e.nivelMinOperacionM) / (e.cotaCoronacionM - e.nivelMinOperacionM)) * 1000) / 10;
}

@Injectable()
export class MockPublicoAdapter extends PublicoPort {
  async semaforo(): Promise<SemaforoPublicoDto[]> {
    const ahora = new Date().toISOString();
    return EMBALSES_DEMO.map((e) => {
      const r = calcularSemaforo(e.lecturas, e.umbrales);
      return {
        embalseId: e.id,
        nombre: e.nombre,
        rio: e.rio,
        semaforo: r.semaforo,
        nivelActualM: r.nivelM,
        porcentajeLlenado: porcentajeLlenado(r.nivelM, e),
        actualizadoEn: r.sinDatos ? null : ahora,
        mensaje: mensajePublico(r.semaforo, r.sinDatos),
      };
    });
  }

  async zonas(): Promise<ZonaPublica[]> {
    return structuredClone(ZONAS_DEMO);
  }
}
