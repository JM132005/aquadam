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
  fijo = false;
  let config = null as { servidorUrl?: unknown; servidorFijo?: unknown } | null;
  try {
    const r = await fetch(rutaConfig, { cache: 'no-store' });
    if (r.ok) config = (await r.json()) as { servidorUrl?: unknown; servidorFijo?: unknown } | null;
  } catch {
    config = null;
  }
  const deConfig = normalizarServidor(config?.servidorUrl);
  // Servidor fijo (APK de pruebas): manda config.json, ignora lo guardado y la app no ofrece cambiarlo.
  if (deConfig && config?.servidorFijo === true) {
    fijo = true;
    return deConfig;
  }
  return servidorGuardado() || deConfig;
}

let fijo = false;

/** true si este paquete trae el servidor fijado (config.json con servidorFijo): no se ofrece cambiarlo. */
export function servidorFijo(): boolean {
  return fijo;
}

function almacenLocal(): Storage | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

export type ResultadoPrueba = { estado: 'CONECTADO' | 'DEGRADADO' | 'SIN_SERVIDOR' | 'CORS' | 'INSEGURO' | 'ERROR'; mensaje: string };

interface EntornoPrueba {
  fetch: typeof fetch;
  /** Protocolo de la página (la app Android corre en https://localhost). */
  protocolo: string;
}

const HOSTS_HTTP_PERMITIDOS = new Set(['localhost', '127.0.0.1', '10.0.2.2']);

/**
 * Prueba la dirección del servidor con GET /health/ready y dice, en una frase, qué pasó y qué hacer (RNF-10).
 * Distingue «no se encontró» de «lo rechazó la app (CORS)»: si la petición normal falla pero una `no-cors`
 * llega, el servidor existe y es el navegador quien bloquea la respuesta.
 * Nunca lanza.
 */
export async function probarServidor(valor: string, entorno: EntornoPrueba = { fetch: (...a) => fetch(...a), protocolo: globalThis.location?.protocol ?? 'https:' }): Promise<ResultadoPrueba> {
  const base = normalizarServidor(valor);
  if (!base) return { estado: 'ERROR', mensaje: 'La dirección no es válida. Escriba una dirección http:// o https:// completa, por ejemplo https://servidor.ejemplo.com.' };
  const url = new URL(base);
  if (entorno.protocolo === 'https:' && url.protocol === 'http:' && !HOSTS_HTTP_PERMITIDOS.has(url.hostname)) {
    return { estado: 'INSEGURO', mensaje: 'La app solo se conecta por https (salvo a este mismo equipo). Use la dirección https:// del túnel o del servidor.' };
  }
  const destino = `${base}/health/ready`;
  const limite = (ms: number) => AbortSignal.timeout(ms);
  try {
    const r = await entorno.fetch(destino, { cache: 'no-store', signal: limite(8000) });
    const cuerpo = (await r.json().catch(() => null)) as { estado?: string } | null;
    if (!cuerpo || typeof cuerpo.estado !== 'string') {
      return { estado: 'ERROR', mensaje: 'Esa dirección responde, pero no es un servidor de AquaDam. Revise que sea la dirección correcta.' };
    }
    if (r.ok) return { estado: 'CONECTADO', mensaje: 'Conectado. El servidor de AquaDam responde con normalidad.' };
    return { estado: 'DEGRADADO', mensaje: `Conectado, pero el servidor avisa de un servicio con problemas (${cuerpo.estado.toLowerCase()}). Puede iniciar sesión; avise al administrador.` };
  } catch {
    try {
      await entorno.fetch(destino, { mode: 'no-cors', cache: 'no-store', signal: limite(8000) });
      return { estado: 'CORS', mensaje: 'El servidor rechazó la app (CORS): existe, pero no permite este origen. Quien administra el servidor debe agregar el origen de la app a WEB_ORIGIN y reiniciarlo.' };
    } catch {
      return { estado: 'SIN_SERVIDOR', mensaje: 'No se encontró el servidor. Revise la dirección, que el servidor esté encendido y que el teléfono tenga Internet (o el cable USB, si usa localhost).' };
    }
  }
}
