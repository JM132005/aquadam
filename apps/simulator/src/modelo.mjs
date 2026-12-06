/**
 * Modelo físico simplificado y modelo de fallos del simulador.
 * Funciones puras y deterministas con semilla: el mismo escenario produce los mismos datos,
 * así los cálculos de confiabilidad (MTTF, MTTR, MTBF) son REPRODUCIBLES (Fase 2).
 */

/** Generador pseudoaleatorio con semilla (mulberry32). */
export function rng(semilla) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Muestra de una distribución exponencial de media `media` (tiempos entre fallos y de reparación). */
export const exponencial = (aleatorio, media) => -Math.log(1 - aleatorio()) * media;

export const G = 9.81;

/** Caudal de una compuerta (misma ecuación que el backend, para que el ACK sea coherente). */
export function caudalCompuerta(c, aperturaPct, nivelM) {
  const H = nivelM - c.cotaUmbralM;
  const a = (aperturaPct / 100) * c.alturaMaxM;
  if (H <= 0 || a <= 0) return 0;
  if (a >= H) return 0.42 * c.anchoM * Math.sqrt(2 * G) * H ** 1.5;
  return c.coefDescarga * c.anchoM * a * Math.sqrt(2 * G * (H - a / 2));
}

/**
 * Avanza el balance hídrico del embalse `dtS` segundos.
 * Entrada: caudal base + crecidas (eventos de lluvia). Salida: suma de compuertas.
 */
export function pasoEmbalse(e, dtS, tSimS) {
  const lluvia = e.eventosLluvia.reduce((acc, ev) => {
    const t = (tSimS - ev.inicioS) / 3600;
    return t < 0 || t > ev.duracionH ? acc : acc + ev.picoMmH * Math.sin((Math.PI * t) / ev.duracionH);
  }, 0);
  const qIn = e.caudalBaseM3s + lluvia * e.respuestaM3sPorMmH;
  const qOut = e.compuertas.reduce((s, c) => s + caudalCompuerta(c, c.aperturaPct, e.nivelM), 0);
  const areaM2 = e.areaEspejoKm2 * 1e6;
  e.nivelM = Math.max(e.nivelMinM, Math.min(e.coronacionM + 0.5, e.nivelM + ((qIn - qOut) * dtS) / areaM2));
  return { qIn, qOut, lluviaMmH: lluvia };
}

/**
 * Máquina de fallos de un componente: alterna OK ↔ FALLA con tiempos exponenciales.
 * Devuelve las transiciones ocurridas en el paso, para registrarlas en fallos.csv.
 */
export function pasoFallos(comp, tSimS, aleatorio) {
  const eventos = [];
  if (comp.estado === 'OK' && tSimS >= comp.proximoCambioS) {
    comp.estado = 'FALLA';
    comp.modoFalla = aleatorio() < 0.6 ? 'SIN_SENAL' : aleatorio() < 0.5 ? 'VALOR_CONGELADO' : 'FUERA_DE_RANGO';
    comp.inicioFallaS = tSimS;
    comp.proximoCambioS = tSimS + exponencial(aleatorio, comp.mttrS);
    eventos.push({ tipo: 'INICIO', modo: comp.modoFalla });
  } else if (comp.estado === 'FALLA' && tSimS >= comp.proximoCambioS) {
    eventos.push({ tipo: 'FIN', modo: comp.modoFalla, duracionS: tSimS - comp.inicioFallaS });
    comp.estado = 'OK';
    comp.modoFalla = null;
    comp.proximoCambioS = tSimS + exponencial(aleatorio, comp.mttfS);
  }
  return eventos;
}
