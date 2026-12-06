import { ErrorApp } from '../../core/errores';
import { environment } from '../../../environments/environment';
import { MockAuthAdapter, MockPublicoAdapter, porcentajeLlenado } from './mock.adapters';
import { EMBALSES_DEMO } from './datos-demo';

describe('Adaptadores de demostración (móvil)', () => {
  it('[TC-970][RF-11][RN-07] el semáforo demo sale del dominio: ignora el sensor en FALLA y la lectura SOSPECHOSA', async () => {
    const s = await new MockPublicoAdapter().semaforo();
    const rc = s.find((x) => x.nombre === 'Embalse Río Claro')!;
    const lj = s.find((x) => x.nombre === 'Presa Las Juntas')!;
    // Río Claro: 104.18 m (válida) → AMARILLO; la de 111.2 m es de un sensor en FALLA y no cuenta.
    expect(rc.semaforo).toBe('AMARILLO');
    expect(rc.nivelActualM).toBe(104.18);
    // Las Juntas: 50.31 m (válida) → VERDE; la de 63.4 m es SOSPECHOSA y no cuenta.
    expect(lj.semaforo).toBe('VERDE');
    expect(lj.mensaje).toContain('normal');
  });

  it('[TC-971][RF-11] porcentaje de llenado entre el nivel mínimo de operación y la coronación', () => {
    const rc = EMBALSES_DEMO[0]!;
    expect(porcentajeLlenado(104.18, rc)).toBe(73.9);
    expect(porcentajeLlenado(null, rc)).toBeNull();
  });

  it('[TC-972][RF-11][RF-13] las zonas públicas no exponen cuántas personas están suscritas', async () => {
    const z = await new MockPublicoAdapter().zonas();
    expect(z.length).toBe(5);
    expect(z.every((x) => !('suscritos' in x))).toBeTrue();
  });

  it('[TC-973][RF-01][RN-11] credenciales inválidas → mismo error del catálogo, exista o no el correo', async () => {
    const auth = new MockAuthAdapter();
    const clave = environment.demo?.clave ?? 'x';
    const errores = await Promise.all([
      auth.login('rmendoza@correo.local', 'mala').catch((e: unknown) => e),
      auth.login('no-existe@correo.local', clave).catch((e: unknown) => e),
    ]);
    for (const e of errores) {
      expect(e).toEqual(jasmine.any(ErrorApp));
      expect((e as ErrorApp).codigo).toBe('CREDENCIALES_INVALIDAS');
    }
  });
});

describe('MockAuthAdapter (rotación del refresh)', () => {
  it('[TC-974][RF-01] login demo entrega permisos del rol y el refresh rota: el anterior deja de servir', async () => {
    const auth = new MockAuthAdapter();
    const s1 = await auth.login('dchavez@aquadam.local', environment.demo!.clave);
    expect(s1.usuario.rol).toBe('OPERADOR');
    expect(s1.usuario.permisos.length).toBeGreaterThan(0);
    const s2 = await auth.refrescar(s1.refreshToken!);
    expect(s2.refreshToken).not.toBe(s1.refreshToken);
    await expectAsync(auth.refrescar(s1.refreshToken!)).toBeRejectedWith(jasmine.objectContaining({ codigo: 'NO_AUTENTICADO' }));
  });
});
