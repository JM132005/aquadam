import { TestBed } from '@angular/core/testing';
import { provideZonelessChangeDetection, signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { Subject } from 'rxjs';
import type { SesionDto } from '@aquadam/contracts';
import { AuthPort, TiempoRealPort } from './ports';
import { SesionStore } from './sesion.store';

const sesion: SesionDto = {
  accessToken: 'token-de-prueba',
  expiraEn: new Date(Date.now() + 900_000).toISOString(),
  usuario: { id: 'u1', nombre: 'Ing. A', email: 'a@x.local', rol: 'INGENIERO', permisos: ['TABLERO_VER', 'MANIOBRA_SOLICITAR'] },
};

describe('SesionStore', () => {
  let store: SesionStore;
  const tiempoReal = { eventos$: new Subject(), estado: signal('DESCONECTADO'), conectar: jasmine.createSpy(), desconectar: jasmine.createSpy() };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        // Al cerrar sesión la app navega a /acceso: la ruta debe existir en la prueba.
        provideRouter([{ path: 'acceso', children: [] }]),
        { provide: AuthPort, useValue: { login: async () => sesion, refrescar: async () => { throw new Error('sin cookie'); }, logout: async () => undefined } },
        { provide: TiempoRealPort, useValue: tiempoReal },
      ],
    });
    store = TestBed.inject(SesionStore);
  });

  it('[TC-810][RF-01] guarda el token solo en memoria, nunca en localStorage/sessionStorage', async () => {
    await store.iniciar('a@x.local', 'x');
    expect(store.token()).toBe('token-de-prueba');
    expect(JSON.stringify({ ...localStorage })).not.toContain('token-de-prueba');
    expect(JSON.stringify({ ...sessionStorage })).not.toContain('token-de-prueba');
  });

  it('[TC-811][RF-02] expone los permisos del rol para mostrar u ocultar opciones', async () => {
    await store.iniciar('a@x.local', 'x');
    expect(store.tiene('MANIOBRA_SOLICITAR')).toBeTrue();
    expect(store.tiene('USUARIOS_GESTIONAR')).toBeFalse();
  });

  it('[TC-812][RF-01] al cerrar sesión se borra el token y se corta el canal en vivo', async () => {
    await store.iniciar('a@x.local', 'x');
    await store.cerrar();
    expect(store.token()).toBeNull();
    expect(tiempoReal.desconectar).toHaveBeenCalled();
  });

  it('[TC-813][RF-01] sin cookie de refresh, restaurar devuelve false', async () => {
    expect(await store.restaurar()).toBeFalse();
  });
});