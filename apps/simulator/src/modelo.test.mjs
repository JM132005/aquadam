import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { rng, pasoFallos, pasoEmbalse } from './modelo.mjs';

describe('Simulador', () => {
  it('[TC-700][RNF-05] la misma semilla produce la misma secuencia (datos reproducibles)', () => {
    const a = rng(42), b = rng(42);
    for (let i = 0; i < 100; i++) assert.equal(a(), b());
  });

  it('[TC-701][RNF-05] el MTTF observado converge al configurado', () => {
    const r = rng(7);
    const comp = { estado: 'OK', mttfS: 3600, mttrS: 600, proximoCambioS: 3600 };
    const fallas = [];
    let ultimoFin = 0;
    for (let t = 0; t < 3600 * 5000; t += 10) {
      for (const ev of pasoFallos(comp, t, r)) {
        if (ev.tipo === 'INICIO') fallas.push(t - ultimoFin);
        else ultimoFin = t;
      }
    }
    const mttf = fallas.slice(1).reduce((s, x) => s + x, 0) / (fallas.length - 1);
    assert.ok(Math.abs(mttf - 3600) / 3600 < 0.1, `MTTF observado ${mttf.toFixed(0)} s`);
  });

  it('[TC-702] abrir compuertas hace bajar el embalse', () => {
    const base = () => ({ nivelM: 105, nivelMinM: 80, coronacionM: 112, areaEspejoKm2: 22, caudalBaseM3s: 180, respuestaM3sPorMmH: 0, eventosLluvia: [],
      compuertas: [{ aperturaPct: 0, anchoM: 12, alturaMaxM: 8, cotaUmbralM: 100, coefDescarga: 0.61 }] });
    const cerrada = base();
    const abierta = base();
    abierta.compuertas[0].aperturaPct = 40;
    for (let i = 0; i < 100; i++) { pasoEmbalse(cerrada, 300, i * 300); pasoEmbalse(abierta, 300, i * 300); }
    assert.ok(abierta.nivelM < cerrada.nivelM);
  });
});
