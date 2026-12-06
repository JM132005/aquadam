import { exigirPermiso } from '../../../../shared-kernel/application/autorizacion';
import { DomainError } from '../../../../shared-kernel/domain/domain-error';
import type { Actor } from '../../../../shared-kernel/domain/actor';
import { Maniobra } from '../../domain/model/maniobra';
import type { ConsultarCompuertas, ConsultarManiobras } from '../ports/in';
import type { FiltroManiobrasVista, ManiobraVista } from '../ports/out';
import { cargarCompuerta, type GateControlDeps } from './deps';

/** Consultas (RF-11). Cada elemento lleva `accionesPermitidas` calculadas por el dominio para ESTE actor. */
export class ConsultarManiobrasService implements ConsultarManiobras {
  constructor(private readonly d: GateControlDeps) {}

  private conAcciones(v: ManiobraVista, actor: Actor) {
    return { ...v, accionesPermitidas: Maniobra.accionesPara(v.estado, v.solicitadaPor.id, actor) };
  }

  async listar(filtro: FiltroManiobrasVista, actor: Actor) {
    exigirPermiso(actor, 'TABLERO_VER');
    const r = await this.d.maniobras.listar(filtro);
    return { total: r.total, items: r.items.map((v) => this.conAcciones(v, actor)) };
  }

  async porId(id: string, actor: Actor) {
    // El operador de campo (sin TABLERO_VER) necesita ver la maniobra que debe confirmar manualmente.
    if (!actor.permisos.has('MANIOBRA_CONFIRMAR_MANUAL')) exigirPermiso(actor, 'TABLERO_VER');
    const r = await this.d.maniobras.listar({ id, pagina: 1, tamano: 1 });
    const v = r.items[0];
    if (!v) throw new DomainError('NO_ENCONTRADO', `Maniobra ${id}`);
    return this.conAcciones(v, actor);
  }
}

export class ConsultarCompuertasService implements ConsultarCompuertas {
  constructor(private readonly d: GateControlDeps) {}

  async listar(actor: Actor, embalseId?: string) {
    exigirPermiso(actor, 'LECTURAS_VER');
    return this.d.compuertas.listar(embalseId);
  }

  async simularApertura(compuertaId: string, aperturaPct: number, actor: Actor) {
    exigirPermiso(actor, 'MANIOBRA_SIMULAR');
    const compuerta = await cargarCompuerta(this.d, compuertaId);
    return this.d.simulacion.simular(compuerta, aperturaPct);
  }
}
