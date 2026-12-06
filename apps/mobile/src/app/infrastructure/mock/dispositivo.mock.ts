/**
 * Puertos del teléfono SIMULADOS: permiten usar la app en el navegador (`ionic serve`) y en las pruebas.
 * Ninguno toca hardware ni guarda en disco.
 */
import { Injectable } from '@angular/core';
import {
  AlmacenSeguroPort,
  type AlmacenLocalPort,
  CamaraPort,
  ConectividadPort,
  type Foto,
  type Notificacion,
  NotificacionesPort,
  type Posicion,
  UbicacionPort,
} from '../../core/dispositivo.ports';

/** Ubicación fija dentro de la zona San Gabriel (ribera, aguas abajo del Embalse Río Claro). */
@Injectable()
export class UbicacionSimulada extends UbicacionPort {
  async actual(): Promise<Posicion> {
    return { latitud: -1.475, longitud: -79.905, precisionM: 12, simulada: false, ts: new Date() };
  }
}

@Injectable()
export class CamaraSimulada extends CamaraPort {
  async tomarFoto(): Promise<Foto> {
    // PNG transparente de 1×1 px.
    const b64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
    return { datos: new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: 'image/png' }), tipo: 'image/png' };
  }
}

@Injectable()
export class NotificacionesSimuladas extends NotificacionesPort {
  private readonly oyentes = new Set<(n: Notificacion) => void>();
  async registrar(): Promise<string | null> {
    return 'token-demo';
  }
  alRecibir(fn: (n: Notificacion) => void): () => void {
    this.oyentes.add(fn);
    return () => this.oyentes.delete(fn);
  }
  /** Para la demo y las pruebas: entrega una notificación como si llegara por push. */
  simular(n: Notificacion): void {
    this.oyentes.forEach((fn) => fn(n));
  }
}

/** Almacén en memoria: sirve como almacén seguro y como almacén local en la demo (se pierde al recargar). */
@Injectable()
export class AlmacenEnMemoria extends AlmacenSeguroPort implements AlmacenLocalPort {
  private readonly datos = new Map<string, string>();
  async leer(clave: string) {
    return this.datos.get(clave) ?? null;
  }
  async guardar(clave: string, valor: string) {
    this.datos.set(clave, valor);
  }
  async borrar(clave: string) {
    this.datos.delete(clave);
  }
}

/** Conectividad del navegador (navigator.onLine): en DevTools se prueba con "Offline". */
@Injectable()
export class ConectividadNavegador extends ConectividadPort {
  enLinea(): boolean {
    return navigator.onLine;
  }
  alCambiar(fn: (enLinea: boolean) => void): () => void {
    const on = () => fn(true);
    const off = () => fn(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }
}

/** Conectividad controlable a mano, para pruebas de la cola sin conexión. */
export class ConectividadSimulada extends ConectividadPort {
  private estado = true;
  private readonly oyentes = new Set<(enLinea: boolean) => void>();
  enLinea(): boolean {
    return this.estado;
  }
  alCambiar(fn: (enLinea: boolean) => void): () => void {
    this.oyentes.add(fn);
    return () => this.oyentes.delete(fn);
  }
  fijar(enLinea: boolean): void {
    this.estado = enLinea;
    this.oyentes.forEach((fn) => fn(enLinea));
  }
}
