import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { AlertaEvacuacion, evacuacionConfirmada } from '../../domain/alerta-evacuacion';
import { DomainError } from '../../../../shared-kernel/domain/domain-error';
import { actor } from '../../../../shared-kernel/__tests__/fakes';

const T0 = new Date('2026-12-06T10:00:00Z');
const ing = actor('ing', 'INGENIERO', ['ALERTA_EMITIR']);
const nueva = () => AlertaEvacuacion.emitir({ id: 'a1', zonaId: 'z1', nivel: 'ROJO', mensaje: 'Evacúe hacia la loma', emisor: ing, ahora: T0 });
const codigo = (fn: () => void) => { try { fn(); } catch (e) { return (e as DomainError).codigo; } return 'SIN_ERROR'; };

describe('Alerta de evacuación', () => {
  it('[TC-600][RN-10][RF-13] con ≥ 80 % de entregas se confirma sin justificación', () => {
    const a = nueva();
    a.registrarEntrega(100, 80);
    a.confirmar(null, T0);
    assert.equal(a.estado, 'CONFIRMADA');
  });

  it('[TC-601][RN-10] con menos de 80 % exige justificación escrita', () => {
    const a = nueva();
    a.registrarEntrega(100, 79);
    assert.equal(codigo(() => a.confirmar(null, T0)), 'ALERTA_CONFIRMACION_INSUFICIENTE');
    assert.equal(codigo(() => a.confirmar('   ', T0)), 'ALERTA_CONFIRMACION_INSUFICIENTE');
    a.confirmar('Barrido puerta a puerta por Defensa Civil completado', T0);
    assert.equal(a.estado, 'CONFIRMADA');
  });

  it('[TC-602][RN-02] evacuación confirmada exige TODAS las zonas MEDIO y ALTO', () => {
    const zonas = [
      { id: 'z1', nivelRiesgo: 'ALTO' as const },
      { id: 'z2', nivelRiesgo: 'MEDIO' as const },
      { id: 'z3', nivelRiesgo: 'BAJO' as const },
    ];
    assert.equal(evacuacionConfirmada(zonas, new Set(['z1'])), false);
    assert.equal(evacuacionConfirmada(zonas, new Set(['z1', 'z2'])), true);
  });

  it('[TC-603][RN-02] sin zonas registradas la respuesta es NO (a prueba de fallos)', () => {
    assert.equal(evacuacionConfirmada([], new Set()), false);
    assert.equal(evacuacionConfirmada([{ id: 'z3', nivelRiesgo: 'BAJO' }], new Set(['z3'])), false);
  });
});
