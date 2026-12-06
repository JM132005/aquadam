import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { caudalCompuerta, propagar } from '../../domain/hidraulica';

const radial = { anchoM: 12, alturaMaxM: 8, cotaUmbralM: 100, coefDescarga: 0.61 };

describe('Modelo hidráulico simplificado', () => {
  it('[TC-500][RF-04] sin carga o compuerta cerrada no hay caudal', () => {
    assert.equal(caudalCompuerta(radial, 50, 99).caudalM3s, 0);
    assert.equal(caudalCompuerta(radial, 0, 108).caudalM3s, 0);
  });

  it('[TC-501][RF-04] orificio: Q = Cd·b·a·√(2gh) verificado a mano', () => {
    // nivel 108 → H = 8; 25 % de 8 m → a = 2; h = 8 − 1 = 7
    const esperado = 0.61 * 12 * 2 * Math.sqrt(2 * 9.81 * 7);
    const r = caudalCompuerta(radial, 25, 108);
    assert.equal(r.regimen, 'ORIFICIO');
    assert.ok(Math.abs(r.caudalM3s - esperado) < 0.01, `${r.caudalM3s} vs ${esperado}`);
  });

  it('[TC-502][RF-04] el caudal crece monótonamente con la apertura', () => {
    let previo = -1;
    for (let p = 0; p <= 100; p += 5) {
      const q = caudalCompuerta(radial, p, 108).caudalM3s;
      assert.ok(q >= previo, `no monótono en ${p}%`);
      previo = q;
    }
  });

  it('[TC-503][RF-04] la propagación ordena las zonas por tiempo de llegada y filtra por umbral de afectación', () => {
    const zonas = [
      { zonaId: 'z3', nombre: 'Lejos', nivelRiesgo: 'ALTO' as const, distanciaPresaKm: 18 },
      { zonaId: 'z1', nombre: 'Cerca', nivelRiesgo: 'ALTO' as const, distanciaPresaKm: 6.5 },
      { zonaId: 'z2', nombre: 'Media', nivelRiesgo: 'BAJO' as const, distanciaPresaKm: 11 },
    ];
    const r = propagar(300, zonas);
    assert.deepEqual(r.map((z) => z.zonaId), ['z1', 'z3']);
    assert.ok(r[0]!.tiempoLlegadaMin < r[1]!.tiempoLlegadaMin);
  });
});
