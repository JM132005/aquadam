import type { RolCodigo } from '@aquadam/contracts';

export interface UsuarioDemo {
  email: string;
  nombre: string;
  rol: RolCodigo;
}

/**
 * Ambiente con backend real (`ionic serve --configuration=development` o build de producción).
 * En el navegador la URL es relativa y la enruta proxy.conf.json; en el teléfono se fijará en M1
 * con la URL pública de la API.
 */
export const environment = {
  nombre: 'api' as 'api' | 'mock',
  adaptadores: 'http' as 'http' | 'mock',
  apiUrl: '/api/v1',
  version: '0.1.0',
  /** Solo en modo demostración: usuarios ficticios para rellenar el acceso. */
  demo: null as { clave: string; usuarios: UsuarioDemo[] } | null,
};
