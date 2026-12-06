/**
 * Máquina de estados de la maniobra (RF-06).
 *
 * Esta tabla ES la especificación ejecutable del proceso crítico. El modelo formal
 * (models/gate-control) debe declarar exactamente los mismos estados y transiciones;
 * el test `maniobra-estado.test.ts` congela esta tabla para que cualquier cambio sea visible en el diff
 * y obligue a actualizar el modelo (Fase 5).
 *
 *   SOLICITADA ──simular──► SIMULADA ──autorizar──► AUTORIZADA ──ejecutar──► EN_EJECUCION ──ack──► EJECUTADA
 *       │  ▲                   │ ▲ (re-simular)          │                         │
 *       │  └───────────────────┘ │                       │                         └─timeout/fallo─► REQUIERE_MANUAL ──operador──► CONFIRMADA_MANUAL
 *       ├──rechazar/cancelar─────┴──► RECHAZADA / CANCELADA ◄──cancelar──┘
 */
export type EstadoManiobra =
  | 'SOLICITADA'
  | 'SIMULADA'
  | 'AUTORIZADA'
  | 'EN_EJECUCION'
  | 'EJECUTADA'
  | 'REQUIERE_MANUAL'
  | 'CONFIRMADA_MANUAL'
  | 'RECHAZADA'
  | 'CANCELADA';

export const TRANSICIONES: Readonly<Record<EstadoManiobra, readonly EstadoManiobra[]>> = {
  SOLICITADA: ['SIMULADA', 'RECHAZADA', 'CANCELADA'],
  SIMULADA: ['SIMULADA', 'AUTORIZADA', 'RECHAZADA', 'CANCELADA'],
  AUTORIZADA: ['EN_EJECUCION', 'CANCELADA'],
  EN_EJECUCION: ['EJECUTADA', 'REQUIERE_MANUAL'],
  REQUIERE_MANUAL: ['CONFIRMADA_MANUAL'],
  EJECUTADA: [],
  CONFIRMADA_MANUAL: [],
  RECHAZADA: [],
  CANCELADA: [],
};

/** Estados en los que la maniobra "ocupa" la compuerta (RN-03). Coincide con el índice parcial en BD. */
export const ESTADOS_ACTIVOS: readonly EstadoManiobra[] = [
  'SOLICITADA',
  'SIMULADA',
  'AUTORIZADA',
  'EN_EJECUCION',
  'REQUIERE_MANUAL',
];

export const ESTADOS_TERMINALES: readonly EstadoManiobra[] = (Object.keys(TRANSICIONES) as EstadoManiobra[]).filter(
  (e) => TRANSICIONES[e].length === 0,
);

export function puedeTransitar(desde: EstadoManiobra, hacia: EstadoManiobra): boolean {
  return TRANSICIONES[desde].includes(hacia);
}
