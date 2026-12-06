import { randomUUID } from 'node:crypto';
import type { ClockPort, IdGeneratorPort } from '../../shared-kernel/application/ports';

export class SystemClock implements ClockPort {
  now(): Date {
    return new Date();
  }
}

export class CryptoIdGenerator implements IdGeneratorPort {
  uuid(): string {
    return randomUUID();
  }
}
