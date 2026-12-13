import type { ConfigConsola } from './config';
import { CLAVE_SERVIDOR, configConServidor, esUrlDeApi, guardarServidor, normalizarServidor, resolverServidor, servidorGuardado } from './servidor';

const BASE: ConfigConsola = { adaptadores: 'http', apiUrl: '/api/v1', tiempoRealUrl: '/tiempo-real', version: 't' };

class AlmacenFalso {
  readonly datos = new Map<string, string>();
  getItem(k: string) { return this.datos.get(k) ?? null; }
  setItem(k: string, v: string) { this.datos.set(k, v); }
  removeItem(k: string) { this.datos.delete(k); }
}

describe('Servidor configurable (RNF-10)', () => {
  it('[TC-986][RNF-10] normaliza a la origen: sin ruta ni barra final; rechaza lo que no es http(s) o trae credenciales', () => {
    expect(normalizarServidor('https://abc.trycloudflare.com/')).toBe('https://abc.trycloudflare.com');
    expect(normalizarServidor('  http://10.0.2.2:3000/api/v1  ')).toBe('http://10.0.2.2:3000');
    expect(normalizarServidor('')).toBe('');
    expect(normalizarServidor('ftp://x.com')).toBe('');
    expect(normalizarServidor('javascript:alert(1)')).toBe('');
    expect(normalizarServidor('https://usuario:clave@x.com')).toBe('');
    expect(normalizarServidor('no es una url')).toBe('');
    expect(normalizarServidor(undefined)).toBe('');
  });

  it('[TC-987][RNF-10] con servidor, la API y el tiempo real apuntan a él; sin servidor o en demo no cambia nada', () => {
    const c = configConServidor(BASE, 'http://10.0.2.2:3000');
    expect(c.apiUrl).toBe('http://10.0.2.2:3000/api/v1');
    expect(c.tiempoRealUrl).toBe('http://10.0.2.2:3000/tiempo-real');
    expect(configConServidor(BASE, '')).toBe(BASE);
    expect(configConServidor(BASE, 'basura')).toBe(BASE);
    const demo: ConfigConsola = { ...BASE, adaptadores: 'mock' };
    expect(configConServidor(demo, 'https://x.com')).toBe(demo);
  });

  it('[TC-988][RNF-10] esUrlDeApi reconoce la API con URL relativa y absoluta, y no confunde otras rutas', () => {
    expect(esUrlDeApi('/api/v1/embalses', '/api/v1')).toBeTrue();
    expect(esUrlDeApi('https://x.com/api/v1/auth/login', 'https://x.com/api/v1')).toBeTrue();
    expect(esUrlDeApi('https://otro.com/api/v1/x', 'https://x.com/api/v1')).toBeFalse();
    expect(esUrlDeApi('/api/v10/x', '/api/v1')).toBeFalse();
    expect(esUrlDeApi('config.json', '/api/v1')).toBeFalse();
  });

  it('[TC-989][RNF-10] el servidor guardado se normaliza; guardar vacío lo borra; un valor inválido no se guarda', () => {
    const a = new AlmacenFalso();
    expect(servidorGuardado(a)).toBe('');
    expect(guardarServidor('https://x.trycloudflare.com/', a)).toBe('https://x.trycloudflare.com');
    expect(a.datos.get(CLAVE_SERVIDOR)).toBe('https://x.trycloudflare.com');
    expect(servidorGuardado(a)).toBe('https://x.trycloudflare.com');
    expect(guardarServidor('ftp://malo', a)).toBe('');
    expect(a.datos.has(CLAVE_SERVIDOR)).toBeFalse();
  });

  describe('resolverServidor', () => {
    afterEach(() => localStorage.removeItem(CLAVE_SERVIDOR));

    it('[TC-990][RNF-10] prioridad: lo guardado por el usuario > config.json > vacío; nunca lanza', async () => {
      const original = globalThis.fetch;
      try {
        globalThis.fetch = (async () => new Response(JSON.stringify({ servidorUrl: 'https://aws.ejemplo.com/' }))) as typeof fetch;
        expect(await resolverServidor()).toBe('https://aws.ejemplo.com');
        guardarServidor('http://10.0.2.2:3000');
        expect(await resolverServidor()).toBe('http://10.0.2.2:3000');
        localStorage.removeItem(CLAVE_SERVIDOR);
        globalThis.fetch = (async () => new Response('<html>', { status: 200 })) as typeof fetch; // fallback de SPA: no es JSON
        expect(await resolverServidor()).toBe('');
        globalThis.fetch = (async () => new Response('', { status: 404 })) as typeof fetch;
        expect(await resolverServidor()).toBe('');
        globalThis.fetch = (async () => { throw new TypeError('sin red'); }) as typeof fetch;
        expect(await resolverServidor()).toBe('');
      } finally {
        globalThis.fetch = original;
      }
    });
  });
});
