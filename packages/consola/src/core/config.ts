import { InjectionToken } from '@angular/core';
import type { RolCodigo } from '@aquadam/contracts';

/**
 * Configuración que la consola recibe de la aplicación que la monta (web o móvil, ADR-09).
 * La biblioteca no lee ningún `environment`: cada marco decide su ambiente y lo entrega aquí.
 */
export interface ConfigConsola {
  /** 'mock' = demostración en memoria con el dominio real de la API; 'http' = API real. */
  adaptadores: 'http' | 'mock';
  apiUrl: string;
  tiempoRealUrl: string;
  version: string;
}

export const CONFIG_CONSOLA = new InjectionToken<ConfigConsola>('CONFIG_CONSOLA');

/** Usuarios ficticios que la pantalla de acceso ofrece para rellenar; solo existe en modo demostración. */
export interface UsuarioDemoAcceso {
  email: string;
  nombre: string;
  rol: RolCodigo;
}
export interface DatosDemoAcceso {
  clave: string;
  usuarios: readonly UsuarioDemoAcceso[];
}
export const DATOS_DEMO_ACCESO = new InjectionToken<DatosDemoAcceso>('DATOS_DEMO_ACCESO');
