import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import type { SesionDto } from '@aquadam/contracts';
import { CONFIG_CONSOLA } from '@aquadam/consola';
import { AlmacenSeguroPort } from '../../core/dispositivo.ports';
import { CLAVE_REFRESH, HttpAuthMovilAdapter, clienteMovilInterceptor } from './auth-movil.adapter';

class AlmacenFalso extends AlmacenSeguroPort {
  readonly datos = new Map<string, string>();
  async leer(c: string) { return this.datos.get(c) ?? null; }
  async guardar(c: string, v: string) { this.datos.set(c, v); }
  async borrar(c: string) { this.datos.delete(c); }
}

const SESION: SesionDto = {
  accessToken: 'acceso-1',
  expiraEn: '2026-12-06T12:15:00Z',
  usuario: { id: 'u1', nombre: 'Ing. Marco Vera', email: 'mvera@aquadam.local', rol: 'INGENIERO', permisos: [] },
};

/** Espera a que el adaptador lea el almacén (asíncrono) y emita la petición. */
const tic = () => new Promise((r) => setTimeout(r, 0));

describe('HttpAuthMovilAdapter (sesión en el teléfono, ADR-09)', () => {
  let auth: HttpAuthMovilAdapter;
  let http: HttpTestingController;
  let almacen: AlmacenFalso;

  beforeEach(() => {
    almacen = new AlmacenFalso();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([clienteMovilInterceptor])),
        provideHttpClientTesting(),
        { provide: CONFIG_CONSOLA, useValue: { adaptadores: 'http', apiUrl: '/api/v1', tiempoRealUrl: '/tiempo-real', version: 't' } },
        { provide: AlmacenSeguroPort, useValue: almacen },
        HttpAuthMovilAdapter,
      ],
    });
    auth = TestBed.inject(HttpAuthMovilAdapter);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('[TC-975][RF-01][RNF-02] el login guarda el refresh SOLO en el almacén seguro y no lo devuelve a la consola', async () => {
    const p = auth.login('mvera@aquadam.local', 'x');
    http.expectOne('/api/v1/auth/login').flush({ ...SESION, refreshToken: 'r-1' });
    const sesion = await p;
    expect(almacen.datos.get(CLAVE_REFRESH)).toBe('r-1');
    expect('refreshToken' in sesion).toBeFalse();
    expect(sesion.accessToken).toBe('acceso-1');
  });

  it('[TC-976][RF-01][RNF-09] renovar envía el refresh guardado y guarda el nuevo (rotación)', async () => {
    almacen.datos.set(CLAVE_REFRESH, 'r-1');
    const p = auth.refrescar();
    await tic();
    const req = http.expectOne('/api/v1/auth/refresh');
    expect(req.request.body).toEqual({ refreshToken: 'r-1' });
    req.flush({ ...SESION, accessToken: 'acceso-2', refreshToken: 'r-2' });
    expect((await p).accessToken).toBe('acceso-2');
    expect(almacen.datos.get(CLAVE_REFRESH)).toBe('r-2');
  });

  it('[TC-977][RF-01][RNF-09] sin refresh guardado no llama a la API: NO_AUTENTICADO', async () => {
    await expectAsync(auth.refrescar()).toBeRejectedWith(jasmine.objectContaining({ codigo: 'NO_AUTENTICADO' }));
    http.expectNone('/api/v1/auth/refresh');
  });

  it('[TC-978][RF-01][RNF-02] un refresh rechazado por la API se borra y no se reintenta', async () => {
    almacen.datos.set(CLAVE_REFRESH, 'r-viejo');
    const p = auth.refrescar();
    await tic();
    http.expectOne('/api/v1/auth/refresh').flush({ codigo: 'NO_AUTENTICADO' }, { status: 401, statusText: 'Unauthorized' });
    await expectAsync(p).toBeRejected();
    expect(almacen.datos.has(CLAVE_REFRESH)).toBeFalse();
  });

  it('[TC-979][RF-01][RNF-01] cerrar sesión borra el refresh del teléfono aunque la API no responda', async () => {
    almacen.datos.set(CLAVE_REFRESH, 'r-1');
    const p = auth.logout();
    await tic();
    const req = http.expectOne('/api/v1/auth/logout');
    expect(req.request.body).toEqual({ refreshToken: 'r-1' });
    req.error(new ProgressEvent('error'));
    await expectAsync(p).toBeRejected();
    expect(almacen.datos.has(CLAVE_REFRESH)).toBeFalse();
  });

  it('[TC-991][RNF-10][RNF-09] X-Cliente: movil también se envía cuando la API tiene URL absoluta (túnel o AWS)', async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([clienteMovilInterceptor])),
        provideHttpClientTesting(),
        { provide: CONFIG_CONSOLA, useValue: { adaptadores: 'http', apiUrl: 'https://x.trycloudflare.com/api/v1', tiempoRealUrl: 'https://x.trycloudflare.com/tiempo-real', version: 't' } },
      ],
    });
    const ctl = TestBed.inject(HttpTestingController);
    void firstValueFrom(TestBed.inject(HttpClient).get('https://x.trycloudflare.com/api/v1/embalses'));
    void firstValueFrom(TestBed.inject(HttpClient).get('https://tercero.com/api/v1/embalses'));
    expect(ctl.expectOne('https://x.trycloudflare.com/api/v1/embalses').request.headers.get('X-Cliente')).toBe('movil');
    expect(ctl.expectOne('https://tercero.com/api/v1/embalses').request.headers.has('X-Cliente')).toBeFalse();
  });

  it('[TC-984][RF-01][RNF-09] el teléfono se identifica con X-Cliente: movil solo ante la API', async () => {
    const cliente = TestBed.inject(HttpClient);
    void firstValueFrom(cliente.get('/api/v1/embalses'));
    void firstValueFrom(cliente.get('/assets/i18n.json'));
    expect(http.expectOne('/api/v1/embalses').request.headers.get('X-Cliente')).toBe('movil');
    expect(http.expectOne('/assets/i18n.json').request.headers.has('X-Cliente')).toBeFalse();
  });
});
