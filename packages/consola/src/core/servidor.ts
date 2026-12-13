import type { ConfigConsola } from './config';

/**
 * URL del servidor configurable SIN tocar código (RNF-10): cambiar de un túnel de pruebas a AWS es cambiar un valor.
 * Prioridad, de mayor a menor:
 *   1. Lo que el usuario guardó en la pantalla de acceso (localStorage): sirve en teléfonos, donde la URL de un
 *      túnel cambia en cada ejecución y no se quiere recompilar el APK.
 *   2. `config.json` junto a la app (`{"servidorUrl": "https://…"}`): se edita en el despliegue o lo escribe
 *      `apps/mobile/scripts/escribir-config.mjs` al compilar el APK (variable AQUADAM_SERVER_URL).
 *   3. Vacío = misma origen (la web con su proxy de desarrollo o nginx).
 * Solo es la ORIGEN del servidor (`https://host[:puerto]`); las rutas `/api/v1` y `/tiempo-real` salen del ambiente.
 */
export const CLAVE_SERVIDOR = 'aquadam.servidor';

/** Devuelve la origen normalizada (sin ruta ni barra final) o '' si el valor no es una URL http(s) válida. */
export function normalizarServidor(valor: unknown): string {
  if (typeof valor !== 'string') return '';
  const texto = valor.trim();
  if (!texto) return '';
  try {
    const url = new URL(texto);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return '';
    if (url.username || url.password) return '';
    return url.origin;
  } catch {
    return '';
  }
}

/** Aplica el servidor a la configuración base: `/api/v1` pasa a `https://host/api/v1`. Sin servidor, no cambia nada. */
export function configConServidor(base: ConfigConsola, servidor: string): ConfigConsola {
  const origen = normalizarServidor(servidor);
  if (!origen || base.adaptadores === 'mock') return base;
  return { ...base, apiUrl: origen + base.apiUrl, tiempoRealUrl: origen + base.tiempoRealUrl };
}

/** ¿La petición va a la API propia? Sirve tanto con URL relativa (`/api/v1`) como absoluta (`https://host/api/v1`). */
export function esUrlDeApi(url: string, apiUrl: string): boolean {
  return url.startsWith(apiUrl.endsWith('/') ? apiUrl : apiUrl + '/') || url === apiUrl;
}

export function servidorGuardado(almacen: Pick<Storage, 'getItem'> | null = almacenLocal()): string {
  try {
    return normalizarServidor(almacen?.getItem(CLAVE_SERVIDOR));
  } catch {
    return '';
  }
}

/** Guarda (o, con '' , borra) el servidor elegido por el usuario. Devuelve la origen guardada o '' si no era válida. */
export function guardarServidor(valor: string, almacen: Pick<Storage, 'setItem' | 'removeItem'> | null = almacenLocal()): string {
  const origen = normalizarServidor(valor);
  if (origen) almacen?.setItem(CLAVE_SERVIDOR, origen);
  else almacen?.removeItem(CLAVE_SERVIDOR);
  return origen;
}

/**
 * Se llama UNA vez antes de arrancar Angular: elige el servidor según la prioridad de arriba.
 * Nunca lanza: si falta `config.json` o está mal, se sigue con la misma origen.
 */
export async function resolverServidor(rutaConfig = 'config.json'): Promise<string> {
  const guardado = servidorGuardado();
  if (guardado) return guardado;
  try {
    const r = await fetch(rutaConfig, { cache: 'no-store' });
    if (!r.ok) return '';
    const json: unknown = await r.json();
    return normalizarServidor((json as { servidorUrl?: unknown } | null)?.servidorUrl);
  } catch {
    return '';
  }
}

function almacenLocal(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}
