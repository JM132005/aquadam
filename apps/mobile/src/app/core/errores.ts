import { MENSAJES_ERROR, type CodigoError, type ErrorApi } from '@aquadam/contracts';

// Igual que apps/web/src/app/core/errores.ts: ambos clientes muestran el mismo catálogo (RF-09).

/**
 * Error de aplicación en el cliente. Todo adaptador traduce sus fallos a esto, así
 * los componentes muestran SIEMPRE el mensaje del catálogo compartido (RF-09)
 * y el código de rastreo para soporte, nunca detalles técnicos.
 */
export class ErrorApp extends Error {
  constructor(
    public readonly codigo: CodigoError,
    mensaje: string,
    public readonly traceId: string | null = null,
    public readonly campos: Record<string, string> = {},
  ) {
    super(mensaje);
  }

  static desdeApi(e: Partial<ErrorApi> | null | undefined, status?: number): ErrorApp {
    if (e?.codigo && e.codigo in MENSAJES_ERROR) {
      return new ErrorApp(e.codigo, e.mensaje ?? MENSAJES_ERROR[e.codigo].mensaje, e.traceId ?? null, e.campos ?? {});
    }
    if (status === 0) return ErrorApp.sinConexion();
    return new ErrorApp('ERROR_INTERNO', MENSAJES_ERROR.ERROR_INTERNO.mensaje, e?.traceId ?? null);
  }

  static desdeCodigo(codigo: CodigoError, campos: Record<string, string> = {}): ErrorApp {
    return new ErrorApp(codigo, MENSAJES_ERROR[codigo].mensaje, `mock-${Math.random().toString(16).slice(2, 10)}`, campos);
  }

  static sinConexion(): ErrorApp {
    return new ErrorApp('SERVICIO_EXTERNO_NO_DISPONIBLE', 'No hay conexión con el servidor. Revise su red; los datos mostrados pueden no estar actualizados.');
  }
}

export const comoErrorApp = (e: unknown): ErrorApp =>
  e instanceof ErrorApp ? e : new ErrorApp('ERROR_INTERNO', MENSAJES_ERROR.ERROR_INTERNO.mensaje);
