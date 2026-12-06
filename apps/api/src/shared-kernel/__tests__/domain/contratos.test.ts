/**
 * RF-08: los esquemas de @aquadam/contracts son la ÚNICA definición de validación.
 * La web y el móvil los usan en formularios; la API, en el ZodPipe. Si cambian aquí, cambian en todas partes.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CrearUsuarioSchema,
  EmitirAlertaSchema,
  LoginSchema,
  SolicitarManiobraSchema,
} from '../../../../../../packages/contracts/src/schemas';

const uuid = '11111111-1111-4111-8111-111111111111';

describe('Contratos de validación compartidos', () => {
  it('[TC-062][RF-08][RN-01] la apertura debe ser un entero entre 0 y 100', () => {
    const base = { compuertaId: uuid, justificacion: 'Descenso preventivo', idempotencyKey: uuid };
    for (const ok of [0, 40, 100]) assert.ok(SolicitarManiobraSchema.safeParse({ ...base, aperturaObjetivoPct: ok }).success);
    for (const mal of [-1, 101, 12.5, '30']) assert.equal(SolicitarManiobraSchema.safeParse({ ...base, aperturaObjetivoPct: mal }).success, false);
  });

  it('[TC-063][RF-08][RF-01] login normaliza el correo y exige contraseña', () => {
    const r = LoginSchema.safeParse({ email: '  MVera@AquaDam.local ', password: 'x' });
    assert.ok(r.success && r.data.email === 'mvera@aquadam.local');
    assert.equal(LoginSchema.safeParse({ email: 'no-es-correo', password: 'x' }).success, false);
  });

  it('[TC-064][RF-08][RNF-01] la política de contraseñas exige 12 caracteres, mayúscula, minúscula y número', () => {
    const u = { nombre: 'Ana Pérez', email: 'ana@x.local', rol: 'OPERADOR' as const };
    assert.equal(CrearUsuarioSchema.safeParse({ ...u, password: 'corta1A' }).success, false);
    assert.equal(CrearUsuarioSchema.safeParse({ ...u, password: 'sinnumerosNiMAYUS' }).success, false);
    assert.ok(CrearUsuarioSchema.safeParse({ ...u, password: 'Represa-Segura-2026' }).success);
  });

  it('[TC-065][RF-08][RF-13] el mensaje de alerta tiene entre 20 y 400 caracteres', () => {
    assert.equal(EmitirAlertaSchema.safeParse({ zonaId: uuid, nivel: 'ROJO', mensaje: 'Evacúe ya' }).success, false);
    assert.ok(EmitirAlertaSchema.safeParse({ zonaId: uuid, nivel: 'ROJO', mensaje: 'Evacúe hacia la loma Santa Ana ahora' }).success);
  });
});
