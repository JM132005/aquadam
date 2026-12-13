/**
 * A1 (plan móvil, RNF-09): un teléfono no tiene la cookie httpOnly del refresh token.
 * Si la petición trae `X-Cliente: movil`, el refresh viaja en el cuerpo (de ida y de vuelta) y no se usa cookie.
 * La web no cambia: sigue con cookie httpOnly + Secure + SameSite=Strict.
 */
export const CABECERA_CLIENTE = 'x-cliente';
export const CLIENTE_MOVIL = 'movil';

interface Solicitud {
  headers: Record<string, string | string[] | undefined>;
  body?: unknown;
  cookies?: Record<string, unknown>;
}

/** @req RNF-09 */
export function esClienteMovil(req: Pick<Solicitud, 'headers'>): boolean {
  return req.headers[CABECERA_CLIENTE] === CLIENTE_MOVIL;
}

/**
 * Devuelve el refresh token recibido, con forma `<usuarioId>.<token>`, de donde corresponda al cliente:
 * cuerpo para el teléfono, cookie para la web. Nunca mezcla las dos fuentes.
 * @req RNF-09
 */
export function refreshDeSolicitud(req: Solicitud, cookie: string): [usuarioId: string, token: string] | null {
  const crudo = esClienteMovil(req) ? (req.body as { refreshToken?: unknown } | undefined)?.refreshToken : req.cookies?.[cookie];
  if (typeof crudo !== 'string') return null;
  const i = crudo.indexOf('.');
  const usuarioId = i > 0 ? crudo.slice(0, i) : '';
  const token = i > 0 ? crudo.slice(i + 1) : '';
  return usuarioId && token ? [usuarioId, token] : null;
}
