import { Injectable, signal } from '@angular/core';
import { ErrorApp } from './errores';

export interface Aviso {
  id: number;
  tipo: 'exito' | 'error' | 'info';
  texto: string;
  traceId?: string | null;
}

/** Mensajes breves de resultado de una acción (ej. "Maniobra autorizada"). */
@Injectable({ providedIn: 'root' })
export class AvisosService {
  private n = 0;
  readonly lista = signal<Aviso[]>([]);

  exito(texto: string): void {
    this.agregar({ tipo: 'exito', texto });
  }

  info(texto: string): void {
    this.agregar({ tipo: 'info', texto });
  }

  error(e: unknown): void {
    const err = e instanceof ErrorApp ? e : null;
    this.agregar({ tipo: 'error', texto: err?.message ?? 'Ocurrió un error inesperado.', traceId: err?.traceId }, 9000);
  }

  cerrar(id: number): void {
    this.lista.update((l) => l.filter((a) => a.id !== id));
  }

  private agregar(a: Omit<Aviso, 'id'>, ms = 4500): void {
    const id = ++this.n;
    this.lista.update((l) => [...l.slice(-3), { ...a, id }]);
    setTimeout(() => this.cerrar(id), ms);
  }
}
