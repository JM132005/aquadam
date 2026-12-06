import type { Actor } from '../../../../shared-kernel/domain/actor';
import type { EstadoSensor, NivelSemaforo } from '../../domain/hidrologia';
import type { EmbalseVista, SensorVista } from './out';

export interface EstadoEmbalse {
  embalse: EmbalseVista;
  nivelActualM: number | null;
  tendenciaMh: number | null;
  caudalEntradaM3s: number | null;
  precipitacion24hMm: number | null;
  semaforo: NivelSemaforo;
  sinDatos: boolean;
  umbrales: { nivel: NivelSemaforo; valorMinM: number; valorMaxM: number }[];
  ultimaLectura: Date | null;
  sensoresOk: number;
  sensoresTotal: number;
}

/** API pública de hydrology para otros módulos (p. ej. hydraulic-simulation). */
export interface ConsultarNivelEmbalse {
  nivelActualM(embalseId: string): Promise<number | null>;
}

export interface ConsultasHidrologia extends ConsultarNivelEmbalse {
  estadoEmbalses(): Promise<EstadoEmbalse[]>;
  sensores(embalseId?: string): Promise<SensorVista[]>;
  serie(sensorId: string, desde: Date, hasta: Date, agregacion: 'RAW' | '5M' | '1H'): Promise<{ sensor: SensorVista; puntos: { ts: Date; valor: number; calidad: string }[] }>;
}

export interface IngestaLecturas {
  registrar(lote: { sensorCodigo: string; valor: number; ts: Date }[], actor: Actor): Promise<{ aceptadas: number; descartadas: number; sospechosas: number }>;
}

export interface GestionSensores {
  cambiarEstado(sensorId: string, estado: EstadoSensor, motivo: string, actor: Actor): Promise<void>;
}

export const CONSULTAR_NIVEL_EMBALSE = Symbol('ConsultarNivelEmbalse');
export const CONSULTAS_HIDROLOGIA = Symbol('ConsultasHidrologia');
export const INGESTA_LECTURAS = Symbol('IngestaLecturas');
export const GESTION_SENSORES = Symbol('GestionSensores');
