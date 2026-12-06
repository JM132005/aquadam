import { Prisma } from '@prisma/client';
import type { UnitOfWorkPort } from '../../shared-kernel/application/ports';
import { DomainError } from '../../shared-kernel/domain/domain-error';
import type { PrismaService } from './prisma.service';

/**
 * Adaptador de UnitOfWorkPort (RN-08, RNF-03).
 * Abre una transacción interactiva y la deja disponible vía AsyncLocalStorage.
 * Si ya hay una transacción abierta (llamada anidada), la reutiliza.
 */
export class PrismaUnitOfWork implements UnitOfWorkPort {
  constructor(private readonly prisma: PrismaService) {}

  async run<T>(fn: () => Promise<T>): Promise<T> {
    if (this.prisma.txContext.getStore()) return fn();
    try {
      return await this.prisma.$transaction((tx) => this.prisma.txContext.run(tx, fn), {
        isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
        timeout: 10_000,
      });
    } catch (e) {
      // Violación de índice único parcial (RN-03) o de CHECK: se traduce a error de dominio.
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
        throw new DomainError('CONFLICTO_CONCURRENCIA', 'Violación de unicidad en transacción', { meta: e.meta });
      }
      throw e;
    }
  }
}
