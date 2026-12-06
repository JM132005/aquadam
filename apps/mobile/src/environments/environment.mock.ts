import type { RolCodigo } from '@aquadam/contracts';

export interface UsuarioDemo {
  email: string;
  nombre: string;
  rol: RolCodigo;
}

/**
 * Ambiente de DEMOSTRACIÓN y pruebas (`ionic serve --configuration=mock`): la app corre sin backend ni teléfono.
 * El semáforo se calcula con el MISMO dominio de la API (ADR-06) y los puertos del teléfono son simulados.
 * Usuarios y clave son los mismos de la web demo y del seed; no son secretos (la demo no tiene datos reales).
 */
export const environment = {
  nombre: 'mock' as 'api' | 'mock',
  adaptadores: 'mock' as 'http' | 'mock',
  apiUrl: '/api/v1',
  version: '0.1.0-mock',
  demo: {
    clave: 'AquaDam-demo-2026',
    usuarios: [
      { email: 'rmendoza@correo.local', nombre: 'Rosa Mendoza', rol: 'CIUDADANO' },
      { email: 'dchavez@aquadam.local', nombre: 'Diego Chávez', rol: 'OPERADOR' },
    ] as UsuarioDemo[],
  } as { clave: string; usuarios: UsuarioDemo[] } | null,
};
