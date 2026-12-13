import { test } from 'node:test';
import assert from 'node:assert/strict';
import { esClienteMovil, refreshDeSolicitud } from '../../infrastructure/in/cliente-movil';

const movil = { 'x-cliente': 'movil' };

test('[TC-994][RNF-09] solo la cabecera X-Cliente: movil identifica al teléfono', () => {
  assert.ok(esClienteMovil({ headers: movil }));
  assert.ok(!esClienteMovil({ headers: {} }));
  assert.ok(!esClienteMovil({ headers: { 'x-cliente': 'web' } }));
});

test('[TC-995][RNF-09] el teléfono entrega el refresh en el cuerpo y la web en la cookie, sin mezclarlos', () => {
  assert.deepEqual(refreshDeSolicitud({ headers: movil, body: { refreshToken: 'u1.abc.def' } }, 'aq_rt'), ['u1', 'abc.def']);
  assert.deepEqual(refreshDeSolicitud({ headers: {}, cookies: { aq_rt: 'u1.abc' } }, 'aq_rt'), ['u1', 'abc']);
  // el teléfono ignora la cookie y la web ignora el cuerpo
  assert.equal(refreshDeSolicitud({ headers: movil, cookies: { aq_rt: 'u1.abc' } }, 'aq_rt'), null);
  assert.equal(refreshDeSolicitud({ headers: {}, body: { refreshToken: 'u1.abc' } }, 'aq_rt'), null);
});

test('[TC-996][RNF-09] un refresh mal formado se rechaza', () => {
  for (const crudo of [undefined, 42, '', 'sinpunto', '.token', 'usuario.']) {
    assert.equal(refreshDeSolicitud({ headers: movil, body: { refreshToken: crudo } }, 'aq_rt'), null, String(crudo));
  }
  assert.equal(refreshDeSolicitud({ headers: movil }, 'aq_rt'), null);
});
