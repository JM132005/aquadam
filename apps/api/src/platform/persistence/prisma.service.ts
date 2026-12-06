import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import { AsyncLocalStorage } from 'node:async_hooks';

/**
 * Cliente Prisma + contexto transaccional.
 * Los repositorios llaman a `db()`: si hay una transacción abierta por PrismaUnitOfWork,
 * obtienen el cliente transaccional; si no, el cliente normal.
 */
@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  readonly txContext = new AsyncLocalStorage<Prisma.TransactionClient>();

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }

  db(): Prisma.TransactionClient {
    return this.txContext.getStore() ?? this;
  }
}
