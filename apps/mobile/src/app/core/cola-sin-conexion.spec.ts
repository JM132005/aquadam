import { AlmacenLocalPort, ConectividadPort } from './dispositivo.ports';
import { CLAVE_COLA, ColaSinConexion, clasificarError, type OperacionPendiente } from './cola-sin-conexion';
import { ErrorApp } from '@aquadam/consola';

class AlmacenFalso extends AlmacenLocalPort {
  readonly datos = new Map<string, string>();
  async leer(c: string) { return this.datos.get(c) ?? null; }
  async guardar(c: string, v: string) { this.datos.set(c, v); }
  async borrar(c: string) { this.datos.delete(c); }
}

class RedFalsa extends ConectividadPort {
  private estado = true;
  private readonly oyentes = new Set<(v: boolean) => void>();
  enLinea() { return this.estado; }
  alCambiar(fn: (v: boolean) => void) { this.oyentes.add(fn); return () => this.oyentes.delete(fn); }
  fijar(v: boolean) { this.estado = v; this.oyentes.forEach((f) => f(v)); }
}

/** Espera a que terminen las promesas encadenadas (sincronizar en segundo plano). */
const tic = () => new Promise((r) => setTimeout(r, 0));

describe('ColaSinConexion', () => {
  let almacen: AlmacenFalso;
  let red: RedFalsa;
  let enviados: OperacionPendiente[];
  let enviar: jasmine.Spy<(op: OperacionPendiente) => Promise<void>>;
  let ahora: Date;
  let programados: { fn: () => void; ms: number }[];

  const nueva = () =>
    new ColaSinConexion({
      almacen,
      conectividad: red,
      enviar,
      reloj: () => ahora,
      programar: (fn, ms) => {
        const p = { fn, ms };
        programados.push(p);
        return () => programados.splice(programados.indexOf(p), 1);
      },
    });

  beforeEach(() => {
    almacen = new AlmacenFalso();
    red = new RedFalsa();
    enviados = [];
    enviar = jasmine.createSpy('enviar').and.callFake(async (op: OperacionPendiente) => void enviados.push(op));
    ahora = new Date('2026-12-06T10:00:00Z');
    programados = [];
  });

  it('[TC-960][RNF-09] sin red guarda la operación de forma persistente y no la envía', async () => {
    red.fijar(false);
    const cola = nueva();
    await cola.encolar('INSPECCION_EJECUTAR', { compuertaId: 'c1' }, 'op-1');
    await cola.sincronizar();
    expect(enviar).not.toHaveBeenCalled();
    // Persistente: otra instancia (la app reabierta) ve la misma operación.
    expect((await nueva().estado()).pendientes.map((o) => o.id)).toEqual(['op-1']);
    expect(almacen.datos.has(CLAVE_COLA)).toBeTrue();
  });

  it('[TC-961][RNF-09] al volver la red envía en orden (FIFO) y vacía la cola', async () => {
    red.fijar(false);
    const cola = nueva();
    cola.iniciar();
    await cola.encolar('A', 1, 'op-1');
    await cola.encolar('B', 2, 'op-2');
    await cola.encolar('C', 3, 'op-3');
    red.fijar(true);
    await tic();
    await cola.sincronizar();
    expect(enviados.map((o) => o.id)).toEqual(['op-1', 'op-2', 'op-3']);
    expect((await cola.estado()).pendientes).toEqual([]);
    cola.detener();
  });

  it('[TC-962][RNF-09] la clave de idempotencia evita duplicados en la cola', async () => {
    red.fijar(false);
    const cola = nueva();
    await cola.encolar('A', 1, 'op-1');
    await cola.encolar('A', 1, 'op-1');
    expect((await cola.estado()).pendientes.length).toBe(1);
  });

  it('[TC-963][RNF-09] un fallo transitorio se reintenta con espera creciente y bloquea a las siguientes', async () => {
    const cola = nueva();
    enviar.and.rejectWith(ErrorApp.sinConexion());
    await cola.encolar('A', 1, 'op-1');
    await cola.encolar('B', 2, 'op-2');
    let e = await cola.sincronizar();
    expect(enviar).toHaveBeenCalledTimes(1);
    expect(e.pendientes.map((o) => [o.id, o.intentos])).toEqual([['op-1', 1], ['op-2', 0]]);
    expect(programados.at(-1)?.ms).toBe(2_000);

    // Antes de la hora de reintento no se vuelve a enviar.
    await cola.sincronizar();
    expect(enviar).toHaveBeenCalledTimes(1);

    ahora = new Date(ahora.getTime() + 2_000);
    e = await cola.sincronizar();
    expect(e.pendientes[0]?.intentos).toBe(2);
    expect(programados.at(-1)?.ms).toBe(4_000);

    // Vuelve el servicio: se envían ambas, en orden.
    enviar.and.callFake(async (op: OperacionPendiente) => void enviados.push(op));
    ahora = new Date(ahora.getTime() + 4_000);
    e = await cola.sincronizar();
    expect(enviados.map((o) => o.id)).toEqual(['op-1', 'op-2']);
    expect(e.pendientes).toEqual([]);
  });

  it('[TC-964][RNF-09] la espera crece 2 s, 4 s, 8 s… y se limita a 5 min', () => {
    const cola = nueva();
    expect([1, 2, 3, 4].map((n) => cola.espera(n))).toEqual([2_000, 4_000, 8_000, 16_000]);
    expect(cola.espera(20)).toBe(300_000);
  });

  it('[TC-965][RNF-09][RF-09] un rechazo de negocio no se reintenta: pasa a fallidas y la cola sigue', async () => {
    const cola = nueva();
    enviar.and.callFake(async (op: OperacionPendiente) => {
      if (op.id === 'op-1') throw ErrorApp.desdeCodigo('SEGREGACION_FUNCIONES');
      enviados.push(op);
    });
    await cola.encolar('A', 1, 'op-1');
    await cola.encolar('B', 2, 'op-2');
    const e = await cola.sincronizar();
    expect(e.fallidas.map((o) => o.id)).toEqual(['op-1']);
    expect(e.fallidas[0]?.ultimoError).toBeTruthy();
    expect(enviados.map((o) => o.id)).toEqual(['op-2']);
    await cola.descartarFallida('op-1');
    expect((await cola.estado()).fallidas).toEqual([]);
  });

  it('[TC-966][RNF-09] encolar mientras se sincroniza no pierde la operación nueva', async () => {
    const cola = nueva();
    let soltar!: () => void;
    enviar.and.callFake((op: OperacionPendiente) => {
      enviados.push(op);
      return op.id === 'op-1' ? new Promise<void>((r) => (soltar = r)) : Promise.resolve();
    });
    await cola.encolar('A', 1, 'op-1');
    const sync = cola.sincronizar();
    await tic();
    await cola.encolar('B', 2, 'op-2');
    soltar();
    const e = await sync;
    expect(enviados.map((o) => o.id)).toEqual(['op-1', 'op-2']);
    expect(e.pendientes).toEqual([]);
  });

  it('[TC-967][RNF-09] clasificación por defecto: sin red o error del servidor → reintentar; regla de negocio → descartar', () => {
    expect(clasificarError(ErrorApp.sinConexion())).toBe('reintentar');
    expect(clasificarError(ErrorApp.desdeCodigo('ERROR_INTERNO'))).toBe('reintentar');
    expect(clasificarError(new TypeError('Failed to fetch'))).toBe('reintentar');
    expect(clasificarError(ErrorApp.desdeCodigo('SEGREGACION_FUNCIONES'))).toBe('descartar');
  });
});
