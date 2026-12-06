import type { GeometriaCompuerta, RegimenFlujo } from '../../domain/hidraulica';

export interface SimularDescargaCmd {
  compuertaId: string;
  embalseId: string;
  geometria: GeometriaCompuerta;
  aperturaPct: number;
  nivelEmbalseM?: number;
}

export interface ResultadoDescarga {
  compuertaId: string;
  aperturaPct: number;
  nivelEmbalseM: number;
  caudalM3s: number;
  velocidadMs: number;
  regimen: RegimenFlujo;
  zonasAfectadas: { zonaId: string; nombre: string; nivelRiesgo: string; tiempoLlegadaMin: number; alturaLaminaM: number }[];
  curva: { aperturaPct: number; caudalM3s: number }[];
  calculadaEn: string;
}

export interface SimularDescarga {
  ejecutar(cmd: SimularDescargaCmd): Promise<ResultadoDescarga>;
}

export const SIMULAR_DESCARGA = Symbol('SimularDescarga');
