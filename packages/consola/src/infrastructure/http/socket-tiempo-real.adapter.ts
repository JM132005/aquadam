import { Injectable, NgZone, inject, signal } from '@angular/core';
import { Subject } from 'rxjs';
import { io, type Socket } from 'socket.io-client';
import type { EventoTiempoReal } from '@aquadam/contracts';
import { CONFIG_CONSOLA } from '../../core/config';
import { TiempoRealPort, type EstadoConexion } from '../../core/ports';

/**
 * Adaptador WebSocket (socket.io) del canal en vivo.
 * Reconexión automática con espera creciente; el estado de conexión se muestra en la barra superior
 * para que el operador sepa si los datos que ve están al día.
 */
@Injectable()
export class SocketTiempoRealAdapter extends TiempoRealPort {
  private readonly zona = inject(NgZone);
  private readonly url = inject(CONFIG_CONSOLA).tiempoRealUrl;
  private socket: Socket | null = null;
  private readonly sujeto = new Subject<EventoTiempoReal>();
  readonly eventos$ = this.sujeto.asObservable();
  readonly estado = signal<EstadoConexion>('DESCONECTADO');

  conectar(token: string): void {
    this.desconectar();
    this.socket = io(this.url, {
      auth: { token },
      transports: ['websocket'],
      reconnectionDelay: 1000,
      reconnectionDelayMax: 15000,
    });
    this.socket.on('connect', () => this.zona.run(() => this.estado.set('CONECTADO')));
    this.socket.on('disconnect', () => this.zona.run(() => this.estado.set('RECONECTANDO')));
    this.socket.on('evento', (e: EventoTiempoReal) => this.zona.run(() => this.sujeto.next(e)));
  }

  desconectar(): void {
    this.socket?.disconnect();
    this.socket = null;
    this.estado.set('DESCONECTADO');
  }
}
