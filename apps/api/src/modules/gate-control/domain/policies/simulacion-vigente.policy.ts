import { DomainError } from '../../../../shared-kernel/domain/domain-error';
import { REGLAS_MANIOBRA } from '../model/reglas';

/**
 * @req RN-05
 * Para autorizar debe existir una simulación con menos de VIGENCIA_SIMULACION_MIN minutos.
 */
export function exigirSimulacionVigente(simuladaEn: Date | null, ahora: Date): void {
  const vigenciaMs = REGLAS_MANIOBRA.VIGENCIA_SIMULACION_MIN * 60_000;
  if (!simuladaEn || ahora.getTime() - simuladaEn.getTime() > vigenciaMs) {
    throw new DomainError('SIMULACION_REQUERIDA', 'Simulación ausente o vencida', {
      simuladaEn: simuladaEn?.toISOString() ?? null,
      vigenciaMin: REGLAS_MANIOBRA.VIGENCIA_SIMULACION_MIN,
    });
  }
}
