import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calcularSemaforo, clasificarLectura, nivelSegunUmbrales, tendenciaMetrosPorHora, type Umbral } from '../../domain/hidrologia';

const umbrales: Umbral[] = [
  { nivel: 'VERDE', valorMinM: 80, valorMaxM: 103 },
  { nivel: 'AMARILLO', valorMinM: 103, valorMaxM: 106.5 },
  { nivel: 'NARANJA', valorMinM: 106.5, valorMaxM: 109.5 },
  { nivel: 'ROJO', valorMinM: 109.5, valorMaxM: 113 },
];
const sensor = { rangoMin: 75, rangoMax: 115, saltoMaximo: 0.5 };

describe('Lecturas', () => {
  it('[TC-400][RN-09] fuera de rango → DESCARTADA; salto grande → SOSPECHOSA', () => {
    assert.equal(clasificarLectura(120, sensor, null), 'DESCARTADA');
    assert.equal(clasificarLectura(Number.NaN, sensor, null), 'DESCARTADA');
    assert.equal(clasificarLectura(100.9, sensor, 100.2), 'SOSPECHOSA');
    assert.equal(clasificarLectura(100.4, sensor, 100.2), 'VALIDA');
  });
});

describe('Semáforo', () => {
  it('[TC-410] cada umbral asigna su nivel; los bordes pertenecen al nivel superior', () => {
    assert.equal(nivelSegunUmbrales(102.99, umbrales), 'VERDE');
    assert.equal(nivelSegunUmbrales(103, umbrales), 'AMARILLO');
    assert.equal(nivelSegunUmbrales(109.5, umbrales), 'ROJO');
    assert.equal(nivelSegunUmbrales(114, umbrales), 'ROJO');
  });

  it('[TC-411][RN-07] un sensor en FALLA no decide el semáforo', () => {
    const r = calcularSemaforo(
      [
        { sensorEstado: 'FALLA', calidad: 'VALIDA', valor: 111 },
        { sensorEstado: 'OK', calidad: 'VALIDA', valor: 101 },
      ],
      umbrales,
    );
    assert.deepEqual(r, { semaforo: 'VERDE', nivelM: 101, sinDatos: false });
  });

  it('[TC-412][RN-07] criterio conservador: manda el mayor nivel válido', () => {
    const r = calcularSemaforo(
      [
        { sensorEstado: 'OK', calidad: 'VALIDA', valor: 104 },
        { sensorEstado: 'DEGRADADO', calidad: 'VALIDA', valor: 107 },
        { sensorEstado: 'OK', calidad: 'SOSPECHOSA', valor: 112 },
      ],
      umbrales,
    );
    assert.equal(r.semaforo, 'NARANJA');
  });

  it('[TC-413][RN-07] sin datos válidos el semáforo NO es verde', () => {
    const r = calcularSemaforo([{ sensorEstado: 'MANTENIMIENTO', calidad: 'VALIDA', valor: 90 }], umbrales);
    assert.deepEqual(r, { semaforo: 'AMARILLO', nivelM: null, sinDatos: true });
  });

  it('[TC-414] la tendencia se calcula en m/h', () => {
    const t0 = new Date('2026-12-06T10:00:00Z').getTime();
    const puntos = [0, 15, 30, 45, 60].map((m) => ({ ts: new Date(t0 + m * 60_000), valor: 100 + (m / 60) * 0.3 }));
    assert.ok(Math.abs(tendenciaMetrosPorHora(puntos)! - 0.3) < 1e-9);
    assert.equal(tendenciaMetrosPorHora(puntos.slice(0, 2)), null);
  });
});
