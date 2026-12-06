import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { Usuario } from '../../domain/usuario';
import { DomainError } from '../../../../shared-kernel/domain/domain-error';
import { actor } from '../../../../shared-kernel/__tests__/fakes';

const T0 = new Date('2026-12-06T10:00:00Z');
const politica = { maxIntentos: 5, bloqueoMinutos: 15 };
const admin = actor('adm', 'ADMIN', ['USUARIOS_GESTIONAR']);

const nuevo = () => Usuario.crear({ id: 'u-1', nombre: 'Ing. A', email: 'a@x.local', passwordHash: 'h', rol: 'INGENIERO', ahora: T0 });

function codigo(fn: () => void) {
  try { fn(); } catch (e) { return (e as DomainError).codigo; }
  return 'SIN_ERROR';
}

describe('Usuario', () => {
  it('[TC-300][RN-11] cinco intentos fallidos bloquean la cuenta 15 minutos', () => {
    const u = nuevo();
    for (let i = 0; i < 4; i++) u.registrarLoginFallido(T0, politica);
    assert.equal(u.estado, 'ACTIVO');
    u.registrarLoginFallido(T0, politica);
    assert.equal(u.estado, 'BLOQUEADO');
    assert.equal(codigo(() => u.exigirPuedeIniciarSesion(new Date(T0.getTime() + 14 * 60_000))), 'CUENTA_BLOQUEADA');
  });

  it('[TC-301][RN-11] el bloqueo vence solo y el contador se reinicia', () => {
    const u = nuevo();
    for (let i = 0; i < 5; i++) u.registrarLoginFallido(T0, politica);
    u.exigirPuedeIniciarSesion(new Date(T0.getTime() + 15 * 60_000));
    assert.equal(u.estado, 'ACTIVO');
    assert.equal(u.snapshot().intentosFallidos, 0);
  });

  it('[TC-302][RN-11] intentos durante el bloqueo no lo extienden', () => {
    const u = nuevo();
    for (let i = 0; i < 5; i++) u.registrarLoginFallido(T0, politica);
    const hasta = u.snapshot().bloqueadoHasta!.getTime();
    u.registrarLoginFallido(new Date(T0.getTime() + 60_000), politica);
    assert.equal(u.snapshot().bloqueadoHasta!.getTime(), hasta);
  });

  it('[TC-303][RN-12] nadie cambia su propio rol ni su propio estado', () => {
    const u = nuevo();
    const elMismo = actor('u-1', 'ADMIN', ['USUARIOS_GESTIONAR']);
    assert.equal(codigo(() => u.cambiarRol('ADMIN', elMismo)), 'AUTOGESTION_NO_PERMITIDA');
    assert.equal(codigo(() => u.cambiarEstado('SUSPENDIDO', elMismo)), 'AUTOGESTION_NO_PERMITIDA');
  });

  it('[TC-304][RF-03] cambiar el rol invalida las sesiones vigentes', () => {
    const u = nuevo();
    u.registrarLoginExitoso(T0, 'hash-refresh', new Date(T0.getTime() + 86_400_000));
    const tv = u.tokenVersion;
    u.cambiarRol('OPERADOR', admin);
    assert.equal(u.tokenVersion, tv + 1);
    assert.equal(u.refreshValido('hash-refresh', T0), false);
  });

  it('[TC-305][RF-01] un usuario suspendido no puede iniciar sesión', () => {
    const u = nuevo();
    u.cambiarEstado('SUSPENDIDO', admin);
    assert.equal(codigo(() => u.exigirPuedeIniciarSesion(T0)), 'CUENTA_SUSPENDIDA');
  });
});
