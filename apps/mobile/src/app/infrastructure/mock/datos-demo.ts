import type { LecturaNivel, Umbral } from '@dominio/hydrology/domain/hidrologia';
import type { ZonaPublica } from '../../core/ports';

/**
 * Datos FICTICIOS de la demostración: los mismos embalses y zonas de la web demo
 * (apps/web/src/app/infrastructure/mock/mundo-simulado.ts) y del seed de la base.
 * Las lecturas incluyen a propósito un sensor en FALLA y una lectura SOSPECHOSA con valores altos:
 * el dominio (RN-07) debe ignorarlas, así que el semáforo NO sube por ellas.
 */
export interface EmbalseDemo {
  id: string;
  codigo: string;
  nombre: string;
  rio: string;
  cotaCoronacionM: number;
  nivelMinOperacionM: number;
  umbrales: Umbral[];
  lecturas: LecturaNivel[];
}

export const E1 = 'e1000000-0000-4000-8000-000000000001';
export const E2 = 'e1000000-0000-4000-8000-000000000002';

export const EMBALSES_DEMO: EmbalseDemo[] = [
  {
    id: E1,
    codigo: 'EMB-RC',
    nombre: 'Embalse Río Claro',
    rio: 'Río Claro',
    cotaCoronacionM: 112,
    nivelMinOperacionM: 82,
    umbrales: [
      { nivel: 'VERDE', valorMinM: 80, valorMaxM: 103 },
      { nivel: 'AMARILLO', valorMinM: 103, valorMaxM: 106.5 },
      { nivel: 'NARANJA', valorMinM: 106.5, valorMaxM: 109.5 },
      { nivel: 'ROJO', valorMinM: 109.5, valorMaxM: 113 },
    ],
    lecturas: [
      { sensorEstado: 'OK', calidad: 'VALIDA', valor: 104.18 },
      { sensorEstado: 'FALLA', calidad: 'VALIDA', valor: 111.2 },
    ],
  },
  {
    id: E2,
    codigo: 'EMB-LJ',
    nombre: 'Presa Las Juntas',
    rio: 'Río Verde',
    cotaCoronacionM: 64,
    nivelMinOperacionM: 45,
    umbrales: [
      { nivel: 'VERDE', valorMinM: 44, valorMaxM: 57 },
      { nivel: 'AMARILLO', valorMinM: 57, valorMaxM: 60 },
      { nivel: 'NARANJA', valorMinM: 60, valorMaxM: 62 },
      { nivel: 'ROJO', valorMinM: 62, valorMaxM: 65 },
    ],
    lecturas: [
      { sensorEstado: 'OK', calidad: 'VALIDA', valor: 50.31 },
      { sensorEstado: 'OK', calidad: 'SOSPECHOSA', valor: 63.4 },
    ],
  },
];

/** Polígono aproximado alrededor de un punto (coordenadas GeoJSON [lon, lat]). */
function poligono(lon: number, lat: number, d = 0.012): ZonaPublica['geometria'] {
  return {
    type: 'Polygon',
    coordinates: [[[lon - d, lat - d], [lon + d, lat - d], [lon + d * 1.3, lat + d], [lon - d * 0.8, lat + d * 1.2], [lon - d, lat - d]]],
  };
}

const zona = (n: number) => `z1000000-0000-4000-8000-00000000000${n}`;

export const ZONAS_DEMO: ZonaPublica[] = [
  { id: zona(1), nombre: 'San Gabriel (ribera)', embalseId: E1, nivelRiesgo: 'ALTO', poblacionEstimada: 4200, distanciaPresaKm: 6.5, geometria: poligono(-79.905, -1.475), rutasEvacuacion: ['Vía a la loma Santa Ana', 'Escuela fiscal 14 (albergue)'], alertaActiva: null },
  { id: zona(2), nombre: 'La Esperanza', embalseId: E1, nivelRiesgo: 'MEDIO', poblacionEstimada: 2600, distanciaPresaKm: 11.2, geometria: poligono(-79.935, -1.505), rutasEvacuacion: ['Camino vecinal al cerro', 'Coliseo parroquial'], alertaActiva: null },
  { id: zona(3), nombre: 'Puerto Lindo', embalseId: E1, nivelRiesgo: 'ALTO', poblacionEstimada: 7800, distanciaPresaKm: 18, geometria: poligono(-79.965, -1.54, 0.016), rutasEvacuacion: ['Avenida del Ejército', 'Unidad educativa central'], alertaActiva: null },
  { id: zona(4), nombre: 'Barrio El Vado', embalseId: E2, nivelRiesgo: 'ALTO', poblacionEstimada: 1900, distanciaPresaKm: 3.1, geometria: poligono(-79.565, -1.918), rutasEvacuacion: ['Puente peatonal norte', 'Casa comunal'], alertaActiva: null },
  { id: zona(5), nombre: 'Santa Rita', embalseId: E2, nivelRiesgo: 'BAJO', poblacionEstimada: 3100, distanciaPresaKm: 9.4, geometria: poligono(-79.6, -1.955), rutasEvacuacion: ['Vía principal hacia el sur'], alertaActiva: null },
];
