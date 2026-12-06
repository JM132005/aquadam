/**
 * Dobles de prueba de los puertos transversales. Sin frameworks: permiten probar
 * dominio y aplicación en milisegundos, sin base de datos (Cleanroom: verificación de la "caja de estado").
 */
import type {
  AuditTrailPort,
  ClockPort,
  EventBusPort,
  IdGeneratorPort,
  RegistroAuditoria,
  UnitOfWorkPort,
} from '../application/ports';
import type { DomainEvent } from '../domain/domain-event';
import type { Actor } from '../domain/actor';

export class RelojFijo implements ClockPort {
  constructor(private actual = new Date('2026-12-06T10:00:00Z')) {}
  now() {
    return new Date(this.actual);
  }
  avanzar(segundos: number) {
    this.actual = new Date(this.actual.getTime() + segundos * 1000);
  }
}

export class IdsSecuenciales implements IdGeneratorPort {
  private n = 0;
  uuid() {
    this.n += 1;
    return `00000000-0000-4000-8000-${String(this.n).padStart(12, '0')}`;
  }
}

/**
 * Unidad de trabajo en memoria con semántica de rollback:
 * los repositorios fake se registran y, si `fn` lanza, restauran su estado previo.
 */
export interface Transaccional {
  tomarFoto(): unknown;
  restaurar(foto: unknown): void;
}

export class UoWEnMemoria implements UnitOfWorkPort {
  private readonly participantes: Transaccional[] = [];
  transacciones = 0;
  revertidas = 0;

  registrar(...p: Transaccional[]) {
    this.participantes.push(...p);
  }

  async run<T>(fn: () => Promise<T>): Promise<T> {
    this.transacciones += 1;
    const fotos = this.participantes.map((p) => p.tomarFoto());
    try {
      return await fn();
    } catch (e) {
      this.participantes.forEach((p, i) => p.restaurar(fotos[i]));
      this.revertidas += 1;
      throw e;
    }
  }
}

export class AuditoriaEnMemoria implements AuditTrailPort, Transaccional {
  registros: RegistroAuditoria[] = [];
  async registrar(r: RegistroAuditoria) {
    this.registros.push(r);
  }
  tomarFoto() {
    return [...this.registros];
  }
  restaurar(foto: unknown) {
    this.registros = foto as RegistroAuditoria[];
  }
  acciones() {
    return this.registros.map((r) => `${r.accion}:${r.resultado}`);
  }
}

export class BusEnMemoria implements EventBusPort {
  publicados: DomainEvent[] = [];
  async publish(e: DomainEvent[]) {
    this.publicados.push(...e);
  }
  tipos() {
    return this.publicados.map((e) => e.tipo);
  }
}

export const actor = (id: string, rol: string, permisos: string[], nombre = id): Actor => ({
  id,
  nombre,
  rol,
  permisos: new Set(permisos),
});
