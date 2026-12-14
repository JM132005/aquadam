import type { ConfigConsola } from './config';
import { CLAVE_SERVIDOR, configConServidor, esUrlDeApi, guardarServidor, normalizarServidor, probarServidor, resolverServidor, servidorFijo, servidorGuardado } from './servidor';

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

    it('[TC-1007][RNF-10] con servidorFijo en config.json manda ese servidor, ignora lo guardado y la app no ofrece cambiarlo', async () => {
      const original = globalThis.fetch;
      try {
        guardarServidor('http://localhost:3000');
        globalThis.fetch = (async () => new Response(JSON.stringify({ servidorUrl: 'https://fijo.trycloudflare.com', servidorFijo: true }))) as typeof fetch;
        expect(await resolverServidor()).toBe('https://fijo.trycloudflare.com');
        expect(servidorFijo()).toBeTrue();
        // sin la marca, lo guardado manda y la app vuelve a ofrecer el cambio
        globalThis.fetch = (async () => new Response(JSON.stringify({ servidorUrl: 'https://fijo.trycloudflare.com' }))) as typeof fetch;
        expect(await resolverServidor()).toBe('http://localhost:3000');
        expect(servidorFijo()).toBeFalse();
      } finally {
        globalThis.fetch = original;
      }
    });
  });
});

describe('probar conexión (RNF-10)', () => {
  const resp = (cuerpo: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(cuerpo), { status }));
  const entorno = (f: (url: string, init?: RequestInit) => Promise<Response>, protocolo = 'https:') => ({ fetch: f as typeof fetch, protocolo });

  it('[TC-1003][RNF-10] un servidor AquaDam sano responde «Conectado»', async () => {
    const r = await probarServidor('https://x.trycloudflare.com/', entorno(() => resp({ estado: 'OK' })));
    expect(r.estado).toBe('CONECTADO');
  });

  it('[TC-1004][RNF-10] si /health/ready dice DEGRADADO (503) se avisa, pero se puede entrar', async () => {
    const r = await probarServidor('https://x.com', entorno(() => resp({ estado: 'DEGRADADO' }, 503)));
    expect(r.estado).toBe('DEGRADADO');
  });

  it('[TC-1005][RNF-10] distingue CORS (la petición no-cors llega) de «no se encontró» (tampoco llega)', async () => {
    const soloNoCors = (_u: string, init?: RequestInit) => (init?.mode === 'no-cors' ? Promise.resolve(new Response(null)) : Promise.reject(new TypeError('Failed to fetch')));
    expect((await probarServidor('https://x.com', entorno(soloNoCors))).estado).toBe('CORS');
    expect((await probarServidor('https://x.com', entorno(() => Promise.reject(new TypeError('x'))))).estado).toBe('SIN_SERVIDOR');
  });

  it('[TC-1006][RNF-10] desde la app (https) rechaza http:// salvo localhost y 10.0.2.2, y avisa si no es AquaDam', async () => {
    const nunca = () => { throw new Error('no debía llamarse'); };
    expect((await probarServidor('http://192.168.1.5:3000', entorno(nunca))).estado).toBe('INSEGURO');
    expect((await probarServidor('http://localhost:3000', entorno(() => resp({ estado: 'OK' })))).estado).toBe('CONECTADO');
    expect((await probarServidor('https://x.com', entorno(() => resp({ hola: 1 })))).estado).toBe('ERROR');
    expect((await probarServidor('no es url', entorno(nunca))).estado).toBe('ERROR');
  });
});
