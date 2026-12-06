import type { AlertaEvacuacion, NivelRiesgoZona } from '../../domain/alerta-evacuacion';

export interface ZonaVista {
  id: string;
  nombre: string;
  embalseId: string;
  nivelRiesgo: NivelRiesgoZona;
  poblacionEstimada: number;
  distanciaPresaKm: number;
  geometria: { type: 'Polygon'; coordinates: number[][][] };
  rutasEvacuacion: string[];
}

export interface ZonaRepository {
  deEmbalse(embalseId: string): Promise<ZonaVista[]>;
  todas(): Promise<ZonaVista[]>;
  porId(id: string): Promise<ZonaVista | null>;
}

export interface AlertaRepository {
  porId(id: string): Promise<AlertaEvacuacion | null>;
  activaDeZona(zonaId: string): Promise<AlertaEvacuacion | null>;
  zonasConAlertaConfirmada(zonaIds: string[]): Promise<Set<string>>;
  guardar(a: AlertaEvacuacion): Promise<void>;
  listar(f: { estado?: string; desde?: Date }): Promise<AlertaEvacuacion[]>;
  suscritosPorZona(): Promise<Map<string, number>>;
}

/** Ciudadanos suscritos cuya ubicación cae dentro de la zona (consulta espacial PostGIS). RNF-02: solo tokens. */
export interface SuscriptoresPort {
  tokensEnZona(zonaId: string): Promise<string[]>;
}

/** RF-13: canal de notificaciones push (Expo/FCM o fake). */
export interface PushNotifierPort {
  enviar(tokens: string[], titulo: string, cuerpo: string, datos: Record<string, string>): Promise<{ enviados: number; entregados: number }>;
}
