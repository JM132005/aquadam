/**
 * Escribe el servidor en el config.json que empaqueta el APK (RNF-10):
 *   AQUADAM_SERVER_URL=https://mi-tunel.trycloudflare.com pnpm mobile:apk:debug
 * Sin la variable, config.json queda vacío (la app usa su origen o la dirección guardada en la pantalla de acceso).
 * Se ejecuta después de `ng build` y antes de `cap sync`; no modifica public/config.json (el del repositorio).
 */
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const destino = join(import.meta.dirname, '..', 'www', 'browser', 'config.json');
const bruto = (process.env.AQUADAM_SERVER_URL ?? '').trim();
let servidorUrl = '';
if (bruto) {
  try {
    const u = new URL(bruto);
    if (!['http:', 'https:'].includes(u.protocol) || u.username || u.password) throw new Error('protocolo o credenciales no permitidos');
    servidorUrl = u.origin;
  } catch (e) {
    console.error(`AQUADAM_SERVER_URL no es una URL http(s) válida (${e.message}). Ejemplo: https://servidor.ejemplo.com`);
    process.exit(1);
  }
}
if (!existsSync(join(destino, '..'))) {
  console.error('No existe www/browser: ejecute primero ng build.');
  process.exit(1);
}
// Con servidor indicado, el APK queda FIJO a él (sin pantalla para cambiarlo), salvo AQUADAM_SERVER_ELEGIBLE=1.
const servidorFijo = !!servidorUrl && process.env.AQUADAM_SERVER_ELEGIBLE !== '1';
writeFileSync(destino, JSON.stringify(servidorFijo ? { servidorUrl, servidorFijo } : { servidorUrl }, null, 2) + '\n');
console.log(servidorUrl ? `APK con servidor${servidorFijo ? ' FIJO' : ''}: ${servidorUrl}` : 'APK sin servidor fijo (se elige en la pantalla de acceso o usa el modo demo).');
