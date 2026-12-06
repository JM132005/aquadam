import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SesionService } from '../../application/use-cases/sesion.service';
import { Usuario } from '../../domain/usuario';
import type { UsuarioRepository } from '../../application/ports/out';
import { DomainError } from '../../../../shared-kernel/domain/domain-error';
import { AuditoriaEnMemoria, RelojFijo, UoWEnMemoria } from '../../../../shared-kernel/__tests__/fakes';

class UsuariosMem implements UsuarioRepository {
  constructor(public u: Usuario) {}
  async porId(id: string) { return id === this.u.id ? this.u : null; }
  async porEmail(e: string) { return e === this.u.email ? this.u : null; }
  async guardar() {}
  async listar() { return { items: [this.u], total: 1 }; }
}

function montar() {
  const reloj = new RelojFijo();
  const u = Usuario.crear({ id: 'u-1', nombre: 'Ing. A', email: 'a@x.local', passwordHash: 'H(correcta)', rol: 'INGENIERO', ahora: reloj.now() });
  const audit = new AuditoriaEnMemoria();
  let n = 0;
  const s = new SesionService({
    usuarios: new UsuariosMem(u),
    roles: { permisosDe: async () => ['TABLERO_VER'] },
    hasher: { hash: async (p) => `H(${p})`, verificar: async (h, p) => h === `H(${p})` },
    tokens: { emitirAcceso: async (p) => ({ token: `jwt:${p.sub}:${p.tv}`, expiraEn: reloj.now() }) },
    secretos: { aleatorio: () => `r${++n}`, hash: (v) => `sha(${v})` },
    uow: new UoWEnMemoria(),
    audit,
    clock: reloj,
    politica: { maxIntentos: 5, bloqueoMinutos: 15, refreshDias: 7 },
  });
  return { s, u, audit, reloj };
}

async function codigo(p: Promise<unknown>) {
  try { await p; } catch (e) { return (e as DomainError).codigo; }
  return 'SIN_ERROR';
}

describe('Sesión', () => {
  it('[TC-310][RF-01][RF-10] login correcto emite tokens y queda auditado', async () => {
    const { s, audit } = montar();
    const r = await s.iniciar('a@x.local', 'correcta', {});
    assert.equal(r.accessToken, 'jwt:u-1:0');
    assert.deepEqual(r.usuario.permisos, ['TABLERO_VER']);
    assert.deepEqual(audit.acciones(), ['LOGIN:OK']);
  });

  it('[TC-311][RF-01] email inexistente y contraseña errónea devuelven el MISMO error', async () => {
    const { s } = montar();
    assert.equal(await codigo(s.iniciar('nadie@x.local', 'x', {})), 'CREDENCIALES_INVALIDAS');
    assert.equal(await codigo(s.iniciar('a@x.local', 'mala', {})), 'CREDENCIALES_INVALIDAS');
  });

  it('[TC-312][RN-11] al quinto fallo, incluso la contraseña correcta es rechazada', async () => {
    const { s, audit } = montar();
    for (let i = 0; i < 5; i++) await codigo(s.iniciar('a@x.local', 'mala', {}));
    assert.equal(await codigo(s.iniciar('a@x.local', 'correcta', {})), 'CUENTA_BLOQUEADA');
    assert.equal(audit.registros.filter((r) => r.resultado === 'DENEGADO').length, 6);
  });

  it('[TC-313][RF-01] el refresh es rotativo: reutilizar uno viejo corta todas las sesiones', async () => {
    const { s } = montar();
    const a = await s.iniciar('a@x.local', 'correcta', {});
    const b = await s.refrescar('u-1', a.refreshToken);
    assert.notEqual(b.refreshToken, a.refreshToken);
    assert.equal(await codigo(s.refrescar('u-1', a.refreshToken)), 'NO_AUTENTICADO');
    assert.equal(await codigo(s.refrescar('u-1', b.refreshToken)), 'NO_AUTENTICADO', 'la sesión legítima también se cortó');
  });
});
