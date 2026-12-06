import { ErrorApp } from '@aquadam/consola';
import type { AlmacenLocalPort, ConectividadPort } from './dispositivo.ports';

/**
 * Cola persistente de operaciones del operador de campo (plan móvil: "almacenamiento local + cola", 14.5).
 * En la presa puede no haber cobertura: la inspección o la confirmación se guardan en el teléfono y se
 * envían cuando vuelve la red. Se usa a partir de M3; en M0 queda construida y probada.
 *
 * Garantías:
 *  - Persistente: sobrevive al cierre de la app (AlmacenLocalPort).
 *  - Sin duplicados: el id de cada operación ES su clave de idempotencia; la API la usa para no
 *    registrar dos veces lo mismo si un envío llegó pero la respuesta se perdió.
 *  - En orden: si una operación no se puede enviar todavía, las siguientes esperan (FIFO).
 *  - Reintento con espera creciente: 2 s, 4 s, 8 s… hasta 5 min, para no agotar la batería ni la red.
 *  - Un rechazo de negocio de la API (p. ej. fuera de la geocerca) no se reintenta: pasa a "fallidas"
 *    para que el operador lo vea; reintentar a ciegas no cambiaría la respuesta.
 */
export interface OperacionPendiente {
  /** Clave de idempotencia (UUID). */
  id: string;
  /** Qué operación es, p. ej. 'INSPECCION_EJECUTAR' o 'MANIOBRA_CONFIRMAR_MANUAL'. */
  tipo: string;
  datos: unknown;
  creadaEn: string;
  intentos: number;
  /** Antes de esta hora no se reintenta (ISO). null = enviar en cuanto haya red. */
  proximoIntentoEn: string | null;
  ultimoError: string | null;
}

export interface EstadoCola {
  pendientes: OperacionPendiente[];
  fallidas: OperacionPendiente[];
}

export type Clasificacion = 'reintentar' | 'descartar';

export interface DependenciasCola {
  almacen: AlmacenLocalPort;
  conectividad: ConectividadPort;
  /** Envía una operación a la API. Lanza un error si no se pudo. */
  enviar: (op: OperacionPendiente) => Promise<void>;
  /** Decide si un error es transitorio (reintentar) o definitivo (descartar). */
  clasificar?: (e: unknown) => Clasificacion;
  reloj?: () => Date;
  programar?: (fn: () => void, ms: number) => () => void;
  esperaBaseMs?: number;
  esperaMaxMs?: number;
}

export const CLAVE_COLA = 'aquadam.cola';

/** Por defecto: sin red o error del servidor → reintentar; error del catálogo (regla de negocio) → descartar. */
export function clasificarError(e: unknown): Clasificacion {
  if (e instanceof ErrorApp) {
    return e.codigo === 'SERVICIO_EXTERNO_NO_DISPONIBLE' || e.codigo === 'ERROR_INTERNO' ? 'reintentar' : 'descartar';
  }
  return 'reintentar';
}

export class ColaSinConexion {
  private readonly reloj: () => Date;
  private readonly programar: (fn: () => void, ms: number) => () => void;
  private readonly clasificar: (e: unknown) => Clasificacion;
  private readonly base: number;
  private readonly max: number;
  private enCurso: Promise<EstadoCola> | null = null;
  private cancelarReintento: (() => void) | null = null;
  private dejarDeEscuchar: (() => void) | null = null;

  constructor(private readonly d: DependenciasCola) {
    this.reloj = d.reloj ?? (() => new Date());
    this.programar =
      d.programar ??
      ((fn, ms) => {
        const t = setTimeout(fn, ms);
        return () => clearTimeout(t);
      });
    this.clasificar = d.clasificar ?? clasificarError;
    this.base = d.esperaBaseMs ?? 2_000;
    this.max = d.esperaMaxMs ?? 300_000;
  }

  /** Espera antes del intento n+1 tras n fallos: base · 2^(n-1), con tope. */
  espera(intentos: number): number {
    return Math.min(this.base * 2 ** Math.max(0, intentos - 1), this.max);
  }

  /** Empieza a sincronizar sola cuando vuelve la red. Devuelve la función para detenerla. */
  iniciar(): () => void {
    this.dejarDeEscuchar = this.d.conectividad.alCambiar((enLinea) => {
      if (enLinea) void this.sincronizar();
    });
    void this.sincronizar();
    return () => this.detener();
  }

  detener(): void {
    this.dejarDeEscuchar?.();
    this.cancelarReintento?.();
    this.dejarDeEscuchar = this.cancelarReintento = null;
  }

  async encolar(tipo: string, datos: unknown, id: string = crypto.randomUUID()): Promise<OperacionPendiente> {
    let resultado!: OperacionPendiente;
    await this.mutar((estado) => {
      const existente = [...estado.pendientes, ...estado.fallidas].find((o) => o.id === id);
      if (existente) {
        resultado = existente;
        return;
      }
      resultado = { id, tipo, datos, creadaEn: this.reloj().toISOString(), intentos: 0, proximoIntentoEn: null, ultimoError: null };
      estado.pendientes.push(resultado);
    });
    return resultado;
  }

  async estado(): Promise<EstadoCola> {
    await this.cadena;
    return this.leer();
  }

  /** Quita una operación fallida después de que el operador la revisó. */
  async descartarFallida(id: string): Promise<void> {
    await this.mutar((estado) => {
      estado.fallidas = estado.fallidas.filter((o) => o.id !== id);
    });
  }

  /** Envía en orden lo que se pueda. Llamadas simultáneas comparten la misma ejecución. */
  sincronizar(): Promise<EstadoCola> {
    this.enCurso ??= this.procesar().finally(() => (this.enCurso = null));
    return this.enCurso;
  }

  /**
   * El envío (que espera a la red) NO bloquea la cola: solo cada lectura-modificación-escritura va de una
   * en una, y siempre sobre el estado guardado más reciente. Así, encolar mientras se sincroniza no pierde nada.
   */
  private async procesar(): Promise<EstadoCola> {
    while (this.d.conectividad.enLinea()) {
      const op = (await this.estado()).pendientes[0];
      if (!op) break;
      const ahora = this.reloj();
      if (op.proximoIntentoEn && new Date(op.proximoIntentoEn) > ahora) {
        this.reprogramar(new Date(op.proximoIntentoEn).getTime() - ahora.getTime());
        break;
      }
      try {
        await this.d.enviar(op);
        await this.mutar((estado) => {
          estado.pendientes = estado.pendientes.filter((o) => o.id !== op.id);
        });
      } catch (e) {
        const descartar = this.clasificar(e) === 'descartar';
        let ms = 0;
        await this.mutar((estado) => {
          const o = estado.pendientes.find((x) => x.id === op.id);
          if (!o) return;
          o.intentos += 1;
          o.ultimoError = e instanceof Error ? e.message : String(e);
          if (descartar) {
            estado.pendientes = estado.pendientes.filter((x) => x.id !== op.id);
            estado.fallidas.push(o);
          } else {
            ms = this.espera(o.intentos);
            o.proximoIntentoEn = new Date(ahora.getTime() + ms).toISOString();
          }
        });
        if (descartar) continue;
        this.reprogramar(ms);
        break;
      }
    }
    return this.estado();
  }

  private cadena: Promise<unknown> = Promise.resolve();

  /** Lectura-modificación-escritura atómica respecto de las demás (cadena de promesas). */
  private mutar(fn: (estado: EstadoCola) => void): Promise<void> {
    const paso = this.cadena.then(async () => {
      const estado = await this.leer();
      fn(estado);
      await this.escribir(estado);
    });
    this.cadena = paso.catch(() => undefined);
    return paso;
  }

  private reprogramar(ms: number): void {
    this.cancelarReintento?.();
    this.cancelarReintento = this.programar(() => void this.sincronizar(), ms);
  }

  private async leer(): Promise<EstadoCola> {
    const texto = await this.d.almacen.leer(CLAVE_COLA);
    if (!texto) return { pendientes: [], fallidas: [] };
    const e = JSON.parse(texto) as Partial<EstadoCola>;
    return { pendientes: e.pendientes ?? [], fallidas: e.fallidas ?? [] };
  }

  private escribir(e: EstadoCola): Promise<void> {
    return this.d.almacen.guardar(CLAVE_COLA, JSON.stringify(e));
  }
}
