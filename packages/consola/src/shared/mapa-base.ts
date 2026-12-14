import * as L from 'leaflet';

/**
 * Mapa de fondo de OpenStreetMap. Su política de uso exige que cada petición diga de qué página viene
 * (cabecera Referer); con `Referrer-Policy: no-referrer` responde 403 «Access blocked». Por eso se envía el origen.
 */
export function capaBase(): L.TileLayer {
  return L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 17,
    attribution: '© OpenStreetMap',
    referrerPolicy: 'strict-origin-when-cross-origin',
  });
}
