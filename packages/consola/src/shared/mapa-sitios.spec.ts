import { aLatLng, colorDeEstado, COLOR_SEMAFORO, coordenadaValida, estadoMapa, filtrarPorEstado, geoJsonALatLng, sinDatosRecientes, type EstadoMapa } from './mapa-sitios';

const AHORA = new Date('2026-12-13T12:00:00Z').getTime();
const hace = (min: number) => new Date(AHORA - min * 60_000).toISOString();

describe('mapa de sitios', () => {
  it('[TC-997][RF-11] la conversión de coordenadas respeta el orden: latitud/longitud → [lat, lng]; GeoJSON [lon, lat] → [lat, lng]', () => {
    expect(aLatLng(-1.4521, -79.8834)).toEqual([-1.4521, -79.8834]);
    expect(geoJsonALatLng([-79.8834, -1.4521])).toEqual([-1.4521, -79.8834]);
    // coordenadas fuera de rango no se dibujan (p. ej. una longitud puesta como latitud)
    expect(aLatLng(120.5, 10)).toBeNull();
    expect(aLatLng(10, -200)).toBeNull();
    expect(aLatLng(NaN, 0)).toBeNull();
    expect(geoJsonALatLng([1])).toBeNull();
    expect(coordenadaValida('1', 2)).toBeFalse();
  });

  it('[TC-998][RF-12] cada nivel del semáforo P1 tiene su propio color y los cuatro son distintos del gris', () => {
    const colores = (['VERDE', 'AMARILLO', 'NARANJA', 'ROJO', 'SIN_DATOS'] as const).map(colorDeEstado);
    expect(new Set(colores).size).toBe(5);
    expect(colorDeEstado('ROJO')).toBe(COLOR_SEMAFORO.ROJO);
  });

  it('[TC-999][RN-09] sin lectura reciente el sitio se dibuja gris, aunque su último semáforo fuera rojo', () => {
    expect(sinDatosRecientes(null, AHORA)).toBeTrue();
    expect(sinDatosRecientes('no es una fecha', AHORA)).toBeTrue();
    expect(sinDatosRecientes(hace(5), AHORA)).toBeFalse();
    expect(sinDatosRecientes(hace(16), AHORA)).toBeTrue();
    expect(estadoMapa({ semaforo: 'ROJO', ultimaLectura: hace(60) }, AHORA)).toBe('SIN_DATOS');
    expect(estadoMapa({ semaforo: 'ROJO', ultimaLectura: hace(1) }, AHORA)).toBe('ROJO');
  });

  it('[TC-1000][RF-12] el filtro por estado deja solo los elegidos y, sin selección, muestra todos', () => {
    const sitios: { id: string; estado: EstadoMapa }[] = [
      { id: 'a', estado: 'VERDE' }, { id: 'b', estado: 'ROJO' }, { id: 'c', estado: 'SIN_DATOS' },
    ];
    expect(filtrarPorEstado(sitios, new Set()).length).toBe(3);
    expect(filtrarPorEstado(sitios, new Set<EstadoMapa>(['ROJO', 'SIN_DATOS'])).map((s) => s.id)).toEqual(['b', 'c']);
  });
});
