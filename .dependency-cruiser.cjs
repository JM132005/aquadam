/**
 * Reglas de arquitectura hexagonal (RNF-10 Mantenibilidad).
 * Se ejecutan en CI: `pnpm arch:check` (API y app móvil). Si una regla se rompe, el build falla.
 * Cada app se analiza con su propio tsconfig (sus alias son distintos): se elige según la carpeta revisada.
 * Evidencia: reports/arch-check.txt generado por el pipeline.
 */
const path = require('node:path');

/** `depcruise apps/mobile/src …` → tsconfig de la app móvil; cualquier otra carpeta → el de la API. */
const app = process.argv.some((a) => a.replaceAll('\\', '/').startsWith('apps/mobile')) ? 'mobile' : 'api';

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
    // ── App móvil (apps/mobile): mismos puertos y adaptadores que la web (plan móvil, sección 3) ──
    {
      name: 'movil-paginas-sin-adaptadores',
      comment: 'features/ y shared/ dependen de los puertos de core/, nunca de un adaptador de infrastructure/.',
      severity: 'error',
      from: { path: '^apps/mobile/src/app/(features|shared)/' },
      to: { path: '^apps/mobile/src/app/infrastructure/' },
    },
    {
      name: 'movil-core-sin-capas-externas',
      comment: 'core/ (puertos, sesión, cola) no conoce adaptadores ni pantallas.',
      severity: 'error',
      from: { path: '^apps/mobile/src/app/core/' },
      to: { path: '^apps/mobile/src/app/(infrastructure|features|shared)/' },
    },
    {
      name: 'movil-capacitor-solo-en-su-adaptador',
      comment: 'Solo infrastructure/capacitor/ habla con el teléfono; el resto pide la capacidad por puerto (dispositivo.ports.ts).',
      severity: 'error',
      from: { path: '^apps/mobile/src/', pathNot: '^apps/mobile/src/app/infrastructure/capacitor/' },
      to: { path: '/@capacitor/' },
    },
    {
      name: 'movil-dominio-api-solo-en-mock',
      comment: 'El modo demo puede ejecutar el dominio de la API (ADR-06); core/ y las pantallas no (regla 3: la app no replica reglas de negocio).',
      severity: 'error',
      from: { path: '^apps/mobile/src/', pathNot: '^apps/mobile/src/app/infrastructure/mock/' },
      to: { path: ['^apps/api/', '^@dominio/'] },
    },
    {
      name: 'movil-de-la-api-solo-el-dominio',
      comment: 'De la API, la app solo puede importar funciones puras de domain/: nunca casos de uso, NestJS ni Prisma.',
      severity: 'error',
      from: { path: '^apps/mobile/src/' },
      to: { path: '^apps/api/', pathNot: '^apps/api/src/(modules/[^/]+|shared-kernel)/domain/' },
    },
    {
      name: 'movil-alias-resuelto',
      comment: 'Un import que no se resuelve dejaría pasar cualquier violación sin detectarla.',
      severity: 'error',
      from: { path: '^apps/mobile/src/' },
      to: { couldNotResolve: true },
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
    tsConfig: { fileName: path.join(__dirname, 'apps', app, 'tsconfig.json') },
    exclude: { path: '__tests__' },
  },
};
