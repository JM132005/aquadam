import { PipeTransform } from '@nestjs/common';
import type { ZodSchema } from 'zod';
import { DomainError } from '../../shared-kernel/domain/domain-error';

/**
 * Valida cuerpo/consulta con los esquemas de @aquadam/contracts (RF-08).
 * Uso: @Body(new ZodPipe(SolicitarManiobraSchema)) body: SolicitarManiobraInput
 */
export class ZodPipe<T> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: ZodSchema<T>) {}

  transform(value: unknown): T {
    const r = this.schema.safeParse(value);
    if (!r.success) {
      const campos: Record<string, string> = {};
      for (const issue of r.error.issues) campos[issue.path.join('.') || '_'] = issue.message;
      throw new DomainError('VALIDACION', 'Entrada inválida', { campos });
    }
    return r.data;
  }
}
