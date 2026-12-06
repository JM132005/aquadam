/**
 * Quién ejecuta una operación. Lo construye el adaptador de entrada (JWT, firma de dispositivo, sistema)
 * y viaja hasta el dominio para reglas como la segregación de funciones (RN-06).
 */
export interface Actor {
  readonly id: string;
  readonly nombre: string;
  readonly rol: string;
  readonly permisos: ReadonlySet<string>;
  readonly ip?: string;
  readonly traceId?: string;
}

/** Actor técnico para procesos automáticos (watchdog, ingesta). */
export const actorSistema = (nombre: string, permisos: string[] = []): Actor => ({
  id: '00000000-0000-0000-0000-000000000000',
  nombre,
  rol: 'SISTEMA',
  permisos: new Set(permisos),
});
