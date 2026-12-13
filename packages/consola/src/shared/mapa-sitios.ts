import type { EstadoEmbalseDto, NivelSemaforo } from '@aquadam/contracts';

/** Un par [latitud, longitud] en el orden que usa Leaflet. */
export type LatLng = [lat: number, lng: number];

/** Minutos sin lecturas a partir de los cuales un sitio se considera «sin datos» (RN-09). */
export const MINUTOS_SIN_DATOS = 15;

/** Color de cada nivel del semáforo P1 y del sitio sin datos recientes. */
export const COLOR_SEMAFORO: Record<NivelSemaforo | 'SIN_DATOS', string> = {
  VERDE: '#2e9e6b',
  AMARILLO: '#fbb315',
  NARANJA: '#f18a59',
  ROJO: '#dc3c3d',
  SIN_DATOS: '#8b9694',
};

export type EstadoMapa = NivelSemaforo | 'SIN_DATOS';

/** Una coordenada es utilizable si ambos valores son números finitos dentro del rango geográfico. */
export function coordenadaValida(lat: unknown, lng: unknown): boolean {
  return typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
}

/**
 * La API entrega latitud y longitud por separado; GeoJSON (PostGIS) usa [lon, lat]; Leaflet usa [lat, lng].
 * Aquí se hace la conversión en un solo lugar. Devuelve null si la coordenada no es válida (el sitio no se dibuja).
 */
export function aLatLng(lat: number, lng: number): LatLng | null {
  return coordenadaValida(lat, lng) ? [lat, lng] : null;
}

/** GeoJSON Point [lon, lat] → [lat, lng]. */
export function geoJsonALatLng(coordenadas: readonly number[]): LatLng | null {
  return coordenadas.length >= 2 ? aLatLng(coordenadas[1], coordenadas[0]) : null;
}

/** Sin lectura, o con la última más vieja que el umbral: el sitio no tiene datos recientes. @req RN-09 */
export function sinDatosRecientes(ultimaLectura: string | null, ahora: number = Date.now(), minutos = MINUTOS_SIN_DATOS): boolean {
  if (!ultimaLectura) return true;
  const t = new Date(ultimaLectura).getTime();
  return Number.isNaN(t) || ahora - t > minutos * 60_000;
}

/** Estado que se dibuja: el semáforo, o gris si no hay datos recientes (un color de semáforo viejo engañaría). */
export function estadoMapa(e: Pick<EstadoEmbalseDto, 'semaforo' | 'ultimaLectura'>, ahora: number = Date.now()): EstadoMapa {
  return sinDatosRecientes(e.ultimaLectura, ahora) ? 'SIN_DATOS' : e.semaforo;
}

export function colorDeEstado(estado: EstadoMapa): string {
  return COLOR_SEMAFORO[estado];
}

/** Filtro por estado: lista vacía = todos. */
export function filtrarPorEstado<T extends { estado: EstadoMapa }>(sitios: readonly T[], estados: ReadonlySet<EstadoMapa>): T[] {
  return estados.size === 0 ? [...sitios] : sitios.filter((s) => estados.has(s.estado));
}
