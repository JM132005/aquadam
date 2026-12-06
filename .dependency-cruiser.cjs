/**
 * Reglas de arquitectura hexagonal (RNF-10 Mantenibilidad).
 * Se ejecutan en CI: `pnpm arch:check`. Si una regla se rompe, el build falla.
 * Evidencia: reports/arch-check.txt generado por el pipeline.
 */
const path = require('node:path');

module.exports = {
  forbidden: [
    {
      name: 'dominio-puro',
      comment: 'domain/ no depende de nada externo: ni frameworks, ni ORM, ni otras capas.',
      severity: 'error',
      from: { path: '(^|/)domain/' },
      to: {
        pathNot: ['(^|/)domain/', 'shared-kernel/domain/'],
      },
    },
    {
      name: 'aplicacion-sin-infraestructura',
      comment: 'application/ solo conoce domain/ y sus propios puertos.',
      severity: 'error',
      from: { path: '(^|/)application/' },
      to: {
        path: ['(^|/)infrastructure/', '(^|/)platform/', '^node_modules/(@nestjs|@prisma|express|socket\\.io)'],
      },
    },
    {
      name: 'modulos-no-se-leen-entre-si-por-dentro',
      comment:
        'Un módulo solo puede usar de otro sus puertos de entrada (application/ports/in.ts). ' +
        'Nunca su dominio, sus casos de uso ni su persistencia.',
      severity: 'error',
      from: { path: '^apps/api/src/modules/([^/]+)/' },
      to: {
        path: '^apps/api/src/modules/([^/]+)/',
        pathNot: [
          '^apps/api/src/modules/$1/',
          '^apps/api/src/modules/[^/]+/application/ports/in\\.ts$',
          // el cableado (*.module.ts) puede importar el módulo Nest de otro contexto para recibir sus puertos
          '^apps/api/src/modules/[^/]+/[^/]+\\.module\\.ts$',
        ],
      },
    },
    {
      name: 'sin-ciclos',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    // Ruta construida desde la carpeta de este archivo (sirve en cualquier equipo y en CI):
    // en Windows TypeScript no encuentra los archivos de `include` si recibe la ruta relativa.
    tsConfig: { fileName: path.join(__dirname, 'apps', 'api', 'tsconfig.json') },
    exclude: { path: '__tests__' },
  },
};
