import { TestBed } from '@angular/core/testing';
import { provideZoneChangeDetection } from '@angular/core';
import { provideRouter, Router } from '@angular/router';
import { AuthPort, type SesionMovil } from './ports';
import { AlmacenSeguroPort } from './dispositivo.ports';
import { CLAVE_REFRESH, SesionStore } from './sesion.store';

/** Almacén seguro falso: deja ver qué se escribió "en el teléfono". */
class AlmacenFalso extends AlmacenSeguroPort {
  readonly datos = new Map<string, string>();
  async leer(c: string) { return this.datos.get(c) ?? null; }
  async guardar(c: string, v: string) { this.datos.set(c, v); }
  async borrar(c: string) { this.datos.delete(c); }
}

const sesion = (refreshToken: string | null, access = 'access-1'): SesionMovil => ({
  accessToken: access,
  expiraEn: new Date(Date.now() + 900_000).toISOString(),
  refreshToken,
  usuario: { id: 'u1', nombre: 'Rosa Mendoza', email: 'rmendoza@correo.local', rol: 'CIUDADANO', permisos: ['ALERTA_VER'] },
});

describe('SesionStore (móvil)', () => {
  let store: SesionStore;
  let almacen: AlmacenFalso;
  let auth: jasmine.SpyObj<AuthPort>;

  beforeEach(() => {
    almacen = new AlmacenFalso();
    auth = jasmine.createSpyObj<AuthPort>('AuthPort', ['login', 'refrescar', 'logout']);
    auth.login.and.resolveTo(sesion('refresh-1'));
    auth.logout.and.resolveTo();
    TestBed.configureTestingModule({
      providers: [
        provideZoneChangeDetection(),
        provideRouter([{ path: 'acceso', children: [] }]),
        { provide: AuthPort, useValue: auth },
        { provide: AlmacenSeguroPort, useValue: almacen },
      ],
    });
    store = TestBed.inject(SesionStore);
  });

  afterEach(() => store.limpiar());

  it('[TC-950][RF-01][RNF-02] el access token vive solo en memoria; en el almacén seguro solo queda el refresh', async () => {
    await store.iniciar('rmendoza@correo.local', 'x');
    expect(store.token()).toBe('access-1');
    expect(almacen.datos.get(CLAVE_REFRESH)).toBe('refresh-1');
    expect([...almacen.datos.values()].join()).not.toContain('access-1');
    expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toContain('access-1');
  });

  it('[TC-951][RF-02] expone los permisos del rol solo para mostrar u ocultar opciones', async () => {
    await store.iniciar('rmendoza@correo.local', 'x');
    expect(store.tiene('ALERTA_VER')).toBeTrue();
    expect(store.tiene('MANIOBRA_SOLICITAR')).toBeFalse();
  });

  it('[TC-952][RF-01] al reabrir la app restaura la sesión con el refresh guardado y guarda el nuevo (rotación)', async () => {
    almacen.datos.set(CLAVE_REFRESH, 'refresh-viejo');
    auth.refrescar.and.resolveTo(sesion('refresh-nuevo', 'access-2'));
    expect(await store.restaurar()).toBeTrue();
    expect(auth.refrescar).toHaveBeenCalledWith('refresh-viejo');
    expect(store.token()).toBe('access-2');
    expect(almacen.datos.get(CLAVE_REFRESH)).toBe('refresh-nuevo');
  });

  it('[TC-953][RF-01] sin refresh guardado, restaurar devuelve false y no llama a la API', async () => {
    expect(await store.restaurar()).toBeFalse();
    expect(auth.refrescar).not.toHaveBeenCalled();
  });

  it('[TC-954][RF-01][RNF-02] si la API rechaza el refresh, se borra del teléfono y no queda sesión', async () => {
    almacen.datos.set(CLAVE_REFRESH, 'refresh-revocado');
    auth.refrescar.and.rejectWith(new Error('NO_AUTENTICADO'));
    expect(await store.restaurar()).toBeFalse();
    expect(almacen.datos.has(CLAVE_REFRESH)).toBeFalse();
    expect(store.autenticado()).toBeFalse();
  });

  it('[TC-955][RF-01] cerrar sesión borra token y refresh aunque la API no responda, y vuelve al acceso', async () => {
    await store.iniciar('rmendoza@correo.local', 'x');
    auth.logout.and.rejectWith(new Error('sin red'));
    const router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);
    await store.cerrar();
    expect(auth.logout).toHaveBeenCalledWith('refresh-1');
    expect(store.token()).toBeNull();
    expect(almacen.datos.has(CLAVE_REFRESH)).toBeFalse();
    expect(router.navigate).toHaveBeenCalledWith(['/acceso'], { queryParams: {} });
  });

  it('[TC-956][RF-01] sin refresh en la respuesta (API anterior a A1), no se guarda nada en el teléfono', async () => {
    auth.login.and.resolveTo(sesion(null));
    await store.iniciar('rmendoza@correo.local', 'x');
    expect(store.autenticado()).toBeTrue();
    expect(almacen.datos.size).toBe(0);
  });
});
