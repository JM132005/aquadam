/**
 * Reporter mínimo para `node --test` (RNF-10, ahorro de contexto): no imprime cada prueba,
 * solo los FALLOS (nombre, archivo y mensaje) y una línea de resumen.
 * Uso: node --test --test-reporter=../../scripts/reporter-breve.mjs --test-reporter-destination=stdout …
 */
export default async function* reporterBreve(eventos) {
  let pasan = 0;
  let omitidas = 0;
  const fallos = [];
  for await (const { type, data } of eventos) {
    if (type !== 'test:pass' && type !== 'test:fail') continue;
    if (data.details?.type === 'suite') continue;
    if (type === 'test:pass') {
      if (data.skip || data.todo) omitidas++;
      else pasan++;
      continue;
    }
    const error = data.details?.error;
    const causa = error?.cause ?? error;
    const mensaje = String(causa?.message ?? causa ?? 'sin mensaje').split('\n').slice(0, 6).join('\n      ');
    const lugar = data.file ? `${data.file.replace(/\\/g, '/').replace(/^.*?\/(apps|packages|scripts)\//, '$1/')}${data.line ? ':' + data.line : ''}` : '';
    fallos.push(`  ✘ ${data.name}\n      ${lugar}\n      ${mensaje}`);
  }
  if (fallos.length) yield `FALLOS (${fallos.length}):\n${fallos.join('\n')}\n`;
  yield `${fallos.length ? '✘' : '✔'} ${pasan} pasan · ${fallos.length} fallan${omitidas ? ` · ${omitidas} omitidas` : ''}\n`;
}
