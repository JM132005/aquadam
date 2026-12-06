/**
 * Puertos de salida transversales. Cada módulo los recibe por constructor;
 * platform/ provee los adaptadores reales y los tests usan dobles en memoria.
 */
import type { DomainEvent } from '../domain/domain-event';
import type { Actor } from '../domain/actor';

export interface ClockPort {
  now(): Date;
}

export interface IdGeneratorPort {
  uuid(): string;
}

/** Ejecuta `fn` dentro de una única transacción. Todo lo que escriban los repositorios dentro, se confirma o se revierte junto. */
export interface UnitOfWorkPort {
  run<T>(fn: () => Promise<T>): Promise<T>;
}

export interface EventBusPort {
  publish(eventos: DomainEvent[]): Promise<void>;
}

export type ResultadoAuditoria = 'OK' | 'DENEGADO' | 'ERROR';

export interface RegistroAuditoria {
  actor: Actor;
  accion: string;
  entidad: string;
  entidadId: string | null;
  resultado: ResultadoAuditoria;
  detalle?: Record<string, unknown>;
}

/** RF-10: registro de auditoría. Si se llama dentro de UnitOfWork.run, participa de la misma transacción (RN-08). */
export interface AuditTrailPort {
  registrar(registro: RegistroAuditoria): Promise<void>;
}

/** Inyección por tokens: símbolos JS puros, sin dependencia de framework. */
export const CLOCK = Symbol('ClockPort');
export const ID_GENERATOR = Symbol('IdGeneratorPort');
export const UNIT_OF_WORK = Symbol('UnitOfWorkPort');
export const EVENT_BUS = Symbol('EventBusPort');
export const AUDIT_TRAIL = Symbol('AuditTrailPort');
