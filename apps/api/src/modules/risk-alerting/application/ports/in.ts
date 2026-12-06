import type { Actor } from '../../../../shared-kernel/domain/actor';
import type { AlertaEvacuacion, NivelSemaforo } from '../../domain/alerta-evacuacion';
import type { ZonaVista } from './out';

/** API pública para gate-control (RN-02). */
export interface ConsultarEstadoEvacuacion {
  evacuacionConfirmadaAguasAbajo(embalseId: string): Promise<boolean>;
}

/** API pública para hydraulic-simulation. */
export interface ConsultarZonas {
  zonasDeEmbalse(embalseId: string): Promise<ZonaVista[]>;
}

export interface GestionAlertas {
  emitir(i: { zonaId: string; mensaje: string; nivel: NivelSemaforo }, actor: Actor): Promise<AlertaEvacuacion>;
  confirmar(alertaId: string, justificacion: string | null, actor: Actor): Promise<AlertaEvacuacion>;
  cerrar(alertaId: string, actor: Actor): Promise<AlertaEvacuacion>;
  listar(actor: Actor, f: { estado?: string }): Promise<{ alerta: AlertaEvacuacion; zona: ZonaVista | undefined }[]>;
  mapa(actor: Actor): Promise<(ZonaVista & { alertaActiva: { id: string; estado: string } | null; suscritos: number })[]>;
}

export const CONSULTAR_ESTADO_EVACUACION = Symbol('ConsultarEstadoEvacuacion');
export const CONSULTAR_ZONAS = Symbol('ConsultarZonas');
export const GESTION_ALERTAS = Symbol('GestionAlertas');
