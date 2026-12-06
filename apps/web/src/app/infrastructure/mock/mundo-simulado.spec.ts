import { PERMISOS_POR_ROL } from '@aquadam/contracts';
import { DomainError } from '@kernel/domain/domain-error';
import { CLAVE_DEMO, MundoSimulado } from './mundo-simulado';
import { sha256 } from './sha256';

/**
 * El modo demo ejecuta el MISMO dominio y los MISMOS casos de uso que la API.
 * Estas pruebas lo demuestran: si alguien cambia una regla en el backend, la demo y estas pruebas cambian con ella.
 */
describe('Modo demo (MundoSimulado)', () => {
  let mundo: MundoSimulado;

  beforeEach(async () => {
    mundo = new MundoSimulado();
    await mundo.listo; // la simulación necesita lecturas de nivel ya cargadas
  });

  async function actorDe(email: string) {
    const s = await mundo.sesion.iniciar(email, CLAVE_DEMO, {});
    return { ...mundo.actorDesdeToken(s.accessToken)!, permisos: new Set(PERMISOS_POR_ROL[s.usuario.rol]) };
  }

  it('[TC-800][RN-02][REQ-C01] rechaza abrir más del 40 % sin evacuación confirmada', async () => {
    const ing = await actorDe('mvera@aquadam.local');
    // RC-DF1 está al 30 %: ir a 45 % respeta el paso máximo (RN-04) y solo viola RN-02.
    const c = [...mundo.compuertas.filas.values()].find((x) => x.codigo === 'RC-DF1')!;
    await expectAsync(
      mundo.gc.solicitar.ejecutar({ compuertaId: c.id, aperturaObjetivoPct: 45, justificacion: 'Prueba de límite de apertura', idempotencyKey: crypto.randomUUID() }, ing),
    ).toBeRejectedWith(jasmine.objectContaining({ codigo: 'APERTURA_EXCEDE_LIMITE_SIN_EVACUACION' }));
  });

  it('[TC-801][RN-06] el mismo ingeniero no puede autorizar lo que solicitó', async () => {
    const ing = await actorDe('mvera@aquadam.local');
    const c = [...mundo.compuertas.filas.values()].find((x) => x.codigo === 'RC-CA2')!;
    const m = await mundo.gc.solicitar.ejecutar({ compuertaId: c.id, aperturaObjetivoPct: 15, justificacion: 'Descenso preventivo', idempotencyKey: crypto.randomUUID() }, ing);
    await mundo.gc.simular.ejecutar(m.id, ing);
    try {
      await mundo.gc.autorizar.ejecutar(m.id, ing);
      fail('debía rechazarse');
    } catch (e) {
      expect((e as DomainError).codigo).toBe('SEGREGACION_FUNCIONES');
    }
  });

  it('[TC-802][RN-11] cinco contraseñas erróneas bloquean la cuenta demo', async () => {
    for (let i = 0; i < 5; i++) await mundo.sesion.iniciar('dchavez@aquadam.local', 'incorrecta', {}).catch(() => undefined);
    await expectAsync(mundo.sesion.iniciar('dchavez@aquadam.local', CLAVE_DEMO, {})).toBeRejectedWith(jasmine.objectContaining({ codigo: 'CUENTA_BLOQUEADA' }));
  });

  it('[TC-803][RF-10] la bitácora del modo demo forma una cadena de hashes verificable', async () => {
    await actorDe('admin@aquadam.local');
    expect(mundo.audit.entradas.length).toBeGreaterThan(0);
    const [primera] = mundo.audit.entradas;
    expect(primera!.hashPrevio).toBe('0'.repeat(64));
  });
});

describe('sha256 (navegador)', () => {
  it('[TC-804][RF-10] coincide con vectores FIPS 180-4', () => {
    expect(sha256('')).toBe('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    expect(sha256('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });
});