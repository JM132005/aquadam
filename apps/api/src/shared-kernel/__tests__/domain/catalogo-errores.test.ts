/**
 * Consistencia entre artefactos (RF-09): todo código de error que el backend puede lanzar
 * debe tener mensaje en el catálogo compartido. Si alguien agrega `new DomainError('NUEVO', ...)`
 * sin documentarlo en @aquadam/contracts, este test falla.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { MENSAJES_ERROR } from '../../../../../../packages/contracts/src/errores';

const SRC = join(import.meta.dirname, '..', '..', '..');

function* ts(dir: string): Generator<string> {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) {
      if (n !== '__tests__') yield* ts(p);
    } else if (n.endsWith('.ts')) yield p;
  }
}

describe('Catálogo de errores', () => {
  it('[TC-060][RF-09] cada código lanzado en el backend existe en MENSAJES_ERROR', () => {
    const usados = new Set<string>();
    for (const f of ts(SRC)) {
      for (const m of readFileSync(f, 'utf8').matchAll(/new DomainError\(\s*'([A-Z_]+)'/g)) usados.add(m[1]!);
    }
    assert.ok(usados.size > 15, `Se esperaban muchos códigos, se encontraron ${usados.size}`);
    const faltantes = [...usados].filter((c) => !(c in MENSAJES_ERROR));
    assert.deepEqual(faltantes, []);
  });

  it('[TC-061][RF-09] ningún mensaje público filtra detalles técnicos', () => {
    for (const [codigo, { mensaje }] of Object.entries(MENSAJES_ERROR)) {
      assert.doesNotMatch(mensaje, /stack|sql|prisma|exception|undefined|null/i, codigo);
    }
  });
});
