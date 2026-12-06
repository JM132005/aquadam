import { DomainError } from '../../../../shared-kernel/domain/domain-error';

/**
 * @req RN-06
 * Segregación de funciones: quien solicita no autoriza (principio de los cuatro ojos).
 * Reforzado también con un CHECK en la base de datos (prisma/restricciones.sql).
 */
export function exigirSegregacion(solicitanteId: string, autorizadorId: string): void {
  if (solicitanteId === autorizadorId) {
    throw new DomainError('SEGREGACION_FUNCIONES', 'El solicitante intentó autorizar su propia maniobra', {
      usuarioId: autorizadorId,
    });
  }
}
