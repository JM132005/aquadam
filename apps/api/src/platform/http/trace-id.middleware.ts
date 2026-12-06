import { Injectable, NestMiddleware } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

/** Asigna un traceId por petición: aparece en logs, en auditoría y en la respuesta de error (RF-09). */
@Injectable()
export class TraceIdMiddleware implements NestMiddleware {
  use(req: Request & { traceId?: string }, res: Response, next: NextFunction) {
    const entrante = req.header('x-trace-id');
    req.traceId = entrante && /^[a-zA-Z0-9-]{8,40}$/.test(entrante) ? entrante : randomBytes(8).toString('hex');
    res.setHeader('x-trace-id', req.traceId);
    next();
  }
}
