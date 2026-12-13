import { test } from 'node:test';
import assert from 'node:assert/strict';
import { esOrigenValida, origenesPermitidos } from '../../origenes';

test('[TC-992][RNF-10] WEB_ORIGIN admite varios orígenes separados por coma, sin espacios ni barra final', () => {
  assert.deepEqual(origenesPermitidos('http://localhost:4200'), ['http://localhost:4200']);
  assert.deepEqual(origenesPermitidos('http://localhost:4200, https://localhost/ ,'), ['http://localhost:4200', 'https://localhost']);
  assert.deepEqual(origenesPermitidos(undefined), []);
});

test('[TC-993][RNF-10] solo se aceptan orígenes exactas http(s): ni comodín, ni rutas, ni otros esquemas', () => {
  assert.ok(esOrigenValida('https://localhost'));
  assert.ok(esOrigenValida('http://10.0.2.2:3000'));
  assert.ok(!esOrigenValida('*'));
  assert.ok(!esOrigenValida('https://x.com/ruta'));
  assert.ok(!esOrigenValida('ftp://x.com'));
  assert.ok(!esOrigenValida('localhost:4200'));
});
