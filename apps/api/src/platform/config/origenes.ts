/**
 * Orígenes web permitidos por CORS (RNF-10: servidor configurable sin tocar código).
 * WEB_ORIGIN admite varios separados por coma, p. ej. la web local y la app Capacitor:
 *   WEB_ORIGIN=http://localhost:4200,https://localhost
 * Cada uno debe ser una ORIGEN exacta (esquema + host[:puerto]), sin ruta; nunca se acepta «*» con credenciales.
 */
export function origenesPermitidos(valor: string | undefined): string[] {
  return (valor ?? '')
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);
}

export function esOrigenValida(o: string): boolean {
  try {
    const u = new URL(o);
    return (u.protocol === 'http:' || u.protocol === 'https:') && u.origin === o;
  } catch {
    return false;
  }
}
