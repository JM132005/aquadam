import type { CalidadLectura, EstadoSensor, NivelSemaforo, Umbral } from '../../domain/hidrologia';

export interface EmbalseVista {
  id: string;
  codigo: string;
  nombre: string;
  rio: string;
  cotaCoronacionM: number;
  cotaCriticaM: number;
  nivelMinOperacionM: number;
  capacidadHm3: number;
  latitud: number;
  longitud: number;
}

export interface SensorVista {
  id: string;
  codigo: string;
  embalseId: string;
  tipo: 'NIVEL' | 'CAUDAL' | 'PRECIPITACION' | 'PIEZOMETRO' | 'SISMICO';
  estado: EstadoSensor;
  unidad: string;
  rangoMin: number;
  rangoMax: number;
  saltoMaximo: number;
  ultimoHeartbeat: Date | null;
  ultimoValor: number | null;
}

export interface EmbalseRepository {
  listar(): Promise<EmbalseVista[]>;
  porId(id: string): Promise<EmbalseVista | null>;
  umbralesVigentes(embalseId: string, en: Date): Promise<Umbral[]>;
}

export interface SensorRepository {
  porCodigo(codigo: string): Promise<SensorVista | null>;
  porId(id: string): Promise<SensorVista | null>;
  deEmbalse(embalseId: string): Promise<SensorVista[]>;
  todos(): Promise<SensorVista[]>;
  registrarHeartbeat(id: string, ts: Date, valor: number): Promise<void>;
  cambiarEstado(id: string, estado: EstadoSensor): Promise<void>;
}

export interface LecturaRepository {
  /** Inserta ignorando duplicados (sensor, ts): reenvíos del dispositivo no duplican datos. */
  insertarLote(l: { sensorId: string; ts: Date; valor: number; calidad: CalidadLectura }[]): Promise<number>;
  ultimas(sensorIds: string[], desde: Date): Promise<{ sensorId: string; ts: Date; valor: number; calidad: CalidadLectura }[]>;
  serie(sensorId: string, desde: Date, hasta: Date, agregacion: 'RAW' | '5M' | '1H'): Promise<{ ts: Date; valor: number; calidad: CalidadLectura }[]>;
}

/** RF-14: integración externa de pronóstico de lluvia. */
export interface PronosticoPort {
  precipitacion24hMm(lat: number, lon: number): Promise<{ mm: number; fuente: 'EN_VIVO' | 'CACHE' } | null>;
}

export type { NivelSemaforo };

export const EMBALSE_REPOSITORY = Symbol('EmbalseRepository');
export const SENSOR_REPOSITORY = Symbol('SensorRepository');
export const LECTURA_REPOSITORY = Symbol('LecturaRepository');
export const PRONOSTICO = Symbol('PronosticoPort');
