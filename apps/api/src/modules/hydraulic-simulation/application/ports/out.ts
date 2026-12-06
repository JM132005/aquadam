import type { ZonaAguasAbajo } from '../../domain/hidraulica';

/** ← hydrology */
export interface NivelEmbalsePort {
  nivelActualM(embalseId: string): Promise<number | null>;
}

/** ← risk-alerting */
export interface ZonasAguasAbajoPort {
  deEmbalse(embalseId: string): Promise<ZonaAguasAbajo[]>;
}
