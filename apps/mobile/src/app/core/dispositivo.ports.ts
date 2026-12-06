/**
 * PUERTOS del teléfono (plan móvil, sección 2: capacidades justificadas).
 *
 * Las páginas nunca importan Capacitor: piden estas capacidades por puerto.
 *   - infrastructure/capacitor/ → adaptadores reales (Geolocation, Camera, PushNotifications, almacenamiento
 *     seguro, Network). Se agregan con el incremento que usa cada capacidad (M1–M3).
 *   - infrastructure/mock/      → simulados para `ionic serve` en el navegador y para las pruebas.
 */

export interface Posicion {
  latitud: number;
  longitud: number;
  /** Radio de incertidumbre en metros (RN-15 exige ≤ 100 m). */
  precisionM: number;
  /** Android informa si la ubicación viene de una app de "ubicación simulada" (riesgo de GPS falso). */
  simulada: boolean;
  ts: Date;
}

/** GPS: suscripción a alertas por ubicación (RF-13) y geocerca del operador (RN-15). */
export abstract class UbicacionPort {
  abstract actual(): Promise<Posicion>;
}

export interface Foto {
  datos: Blob;
  tipo: 'image/jpeg' | 'image/png';
}

/** Cámara: evidencia del desbordamiento (P6) y de la compuerta abierta (RN-18). */
export abstract class CamaraPort {
  abstract tomarFoto(): Promise<Foto>;
}

export interface Notificacion {
  titulo: string;
  cuerpo: string;
  datos: Record<string, string>;
}

/** Push (FCM): alertas al ciudadano y aviso al operador de apertura manual (RF-13, RNF-12). */
export abstract class NotificacionesPort {
  /** Pide permiso y devuelve el token del dispositivo, o null si el usuario no lo concede. */
  abstract registrar(): Promise<string | null>;
  /** Devuelve la función para dejar de escuchar. */
  abstract alRecibir(fn: (n: Notificacion) => void): () => void;
}

/**
 * Almacenamiento SEGURO (Android Keystore): solo para secretos, como el refresh token (RF-01, RNF-02).
 * El teléfono no tiene cookie httpOnly; esto la reemplaza.
 */
export abstract class AlmacenSeguroPort {
  abstract leer(clave: string): Promise<string | null>;
  abstract guardar(clave: string, valor: string): Promise<void>;
  abstract borrar(clave: string): Promise<void>;
}

/** Almacenamiento local NO secreto (datos de trabajo, como la cola sin conexión). */
export abstract class AlmacenLocalPort {
  abstract leer(clave: string): Promise<string | null>;
  abstract guardar(clave: string, valor: string): Promise<void>;
  abstract borrar(clave: string): Promise<void>;
}

/** Red: la cola sin conexión espera a que vuelva la cobertura para sincronizar (14.5 conectividad). */
export abstract class ConectividadPort {
  abstract enLinea(): boolean;
  /** Devuelve la función para dejar de escuchar. */
  abstract alCambiar(fn: (enLinea: boolean) => void): () => void;
}
