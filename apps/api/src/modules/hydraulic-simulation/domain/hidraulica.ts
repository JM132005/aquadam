/**
 * Modelo hidráulico SIMPLIFICADO para apoyo a la decisión (P5). No sustituye un modelo HEC-RAS calibrado:
 * su objetivo es dar al ingeniero un orden de magnitud y comparar escenarios antes de autorizar.
 * Las hipótesis y sus límites se documentan en docs/03-confiabilidad/modelo-hidraulico.md.
 */

export const G = 9.81;
/** Coeficiente de vertedero de cresta ancha (flujo libre bajo compuerta abierta). */
export const CD_VERTEDERO = 0.42;

export interface GeometriaCompuerta {
  anchoM: number;
  alturaMaxM: number;
  cotaUmbralM: number;
  coefDescarga: number;
}

export type RegimenFlujo = 'SIN_DESCARGA' | 'ORIFICIO' | 'VERTEDERO';

/**
 * Caudal por una compuerta de abertura `a` con el embalse en `nivelM`.
 *  - Orificio (compuerta sumergida):  Q = Cd · b · a · √(2·g·h),  h = carga hasta el centro de la abertura
 *  - Vertedero (la lámina no alcanza el borde de la compuerta): Q = Cdv · b · √(2·g) · H^1.5
 */
export function caudalCompuerta(g: GeometriaCompuerta, aperturaPct: number, nivelM: number): { caudalM3s: number; regimen: RegimenFlujo; velocidadMs: number } {
  const H = nivelM - g.cotaUmbralM;
  const a = (aperturaPct / 100) * g.alturaMaxM;
  if (H <= 0 || a <= 0) return { caudalM3s: 0, regimen: 'SIN_DESCARGA', velocidadMs: 0 };

  if (a >= H) {
    const q = CD_VERTEDERO * g.anchoM * Math.sqrt(2 * G) * H ** 1.5;
    return { caudalM3s: redondear(q), regimen: 'VERTEDERO', velocidadMs: redondear(q / (g.anchoM * H)) };
  }
  const h = H - a / 2;
  const v = Math.sqrt(2 * G * h);
  return { caudalM3s: redondear(g.coefDescarga * g.anchoM * a * v), regimen: 'ORIFICIO', velocidadMs: redondear(v) };
}

export interface ZonaAguasAbajo {
  zonaId: string;
  nombre: string;
  nivelRiesgo: 'BAJO' | 'MEDIO' | 'ALTO';
  distanciaPresaKm: number;
}

/** Caudal a partir del cual cada tipo de zona se considera afectada (parámetro calibrable). */
export const CAUDAL_AFECTACION_M3S = { ALTO: 150, MEDIO: 400, BAJO: 900 } as const;

/**
 * Propagación aguas abajo aproximada:
 *  - celeridad de la onda c ≈ 1.5 + 0.002·Q  (m/s), acotada a [1.5, 6]
 *  - altura de lámina h ≈ 0.35·Q^0.4  (relación empírica de cauce ancho)
 */
export function propagar(caudalM3s: number, zonas: ZonaAguasAbajo[]) {
  const c = Math.min(6, Math.max(1.5, 1.5 + 0.002 * caudalM3s));
  const lamina = caudalM3s > 0 ? 0.35 * caudalM3s ** 0.4 : 0;
  return zonas
    .filter((z) => caudalM3s >= CAUDAL_AFECTACION_M3S[z.nivelRiesgo])
    .map((z) => ({
      zonaId: z.zonaId,
      nombre: z.nombre,
      nivelRiesgo: z.nivelRiesgo,
      tiempoLlegadaMin: Math.round((z.distanciaPresaKm * 1000) / c / 60),
      alturaLaminaM: redondear(lamina),
    }))
    .sort((a, b) => a.tiempoLlegadaMin - b.tiempoLlegadaMin);
}

const redondear = (x: number) => Math.round(x * 1000) / 1000;
