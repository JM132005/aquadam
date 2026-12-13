/**
 * Reglas de arquitectura hexagonal (RNF-10 Mantenibilidad).
 * Se ejecutan en CI: `pnpm arch:check` (API, consola compartida, web y app móvil). Si una regla se rompe, el build falla.
 * Cada app se analiza con su propio tsconfig (sus alias son distintos): se elige según la carpeta revisada.
 * Evidencia: reports/arch-check.txt generado por el pipeline.
 */
const path = require('node:path');

/** Carpeta revisada → su tsconfig (cada una tiene sus alias): apps/mobile, apps/web, packages/consola; cualquier otra → la API. */
const revisada = process.argv.map((a) => a.replaceAll('\\', '/')).find((a) => /^(apps\/(mobile|web)|packages\/consola)(\/|$)/.test(a));
const tsconfig = revisada ? revisada.split('/').slice(0, 2) : ['apps', 'api'];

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
    // ── Consola compartida (packages/consola, ADR-09): la usan la web y el móvil ──
    {
      name: 'consola-sin-ionic-ni-capacitor',
      comment: 'La consola es Angular puro: el marco Ionic y el teléfono son asunto de apps/mobile.',
      severity: 'error',
      from: { path: '^packages/consola/' },
      to: { path: ['/@ionic/', '/@capacitor/'] },
    },
    {
      name: 'consola-no-conoce-las-apps',
      comment: 'La biblioteca no depende de quien la usa (ni de sus environments): recibe la configuración por CONFIG_CONSOLA.',
      severity: 'error',
      from: { path: '^packages/consola/' },
      to: { path: '^apps/(web|mobile)/' },
    },
    {
      name: 'consola-paginas-sin-adaptadores',
      comment: 'features/, shared/ y application/ dependen de los puertos de core/, nunca de un adaptador de infrastructure/.',
      severity: 'error',
      from: { path: '^packages/consola/src/(features|shared|application)/' },
      to: { path: '^packages/consola/src/infrastructure/' },
    },
    {
      name: 'consola-core-sin-capas-externas',
      comment: 'core/ (puertos, sesión, guards, errores) no conoce adaptadores, pantallas ni la capa de aplicación.',
      severity: 'error',
      from: { path: '^packages/consola/src/core/' },
      to: { path: '^packages/consola/src/(infrastructure|features|shared|application)/' },
    },
    {
      name: 'consola-api-solo-en-mock',
      comment: 'Solo el modo demo (infrastructure/mock) ejecuta código de la API (ADR-06); las pantallas no replican reglas (regla 3).',
      severity: 'error',
      from: { path: '^packages/consola/', pathNot: '^packages/consola/src/infrastructure/mock/' },
      to: {
        path: '^apps/api/',
        // Excepción conocida (heredada de la web, no se cambia en la extracción): el tablero y la simulación usan
        // la física pura de hidraulica.ts para la vista previa. Deuda: pasar por un puerto (ver plan móvil, ADR-09).
        pathNot: '^apps/api/src/modules/hydraulic-simulation/domain/hidraulica\\.ts$',
      },
    },
    {
      name: 'consola-de-la-api-solo-dominio-y-casos-de-uso',
      comment: 'El modo demo usa dominio y casos de uso de la API, nunca su infraestructura (NestJS, Prisma).',
      severity: 'error',
      from: { path: '^packages/consola/' },
      to: { path: '^apps/api/', pathNot: '^apps/api/src/(modules/[^/]+|shared-kernel)/(domain|application)/' },
    },
    {
      name: 'consola-alias-resuelto',
      comment: 'Un import que no se resuelve dejaría pasar cualquier violación sin detectarla.',
      severity: 'error',
      from: { path: '^(packages/consola|apps/web)/' },
      to: { couldNotResolve: true },
    },
    {
      name: 'web-marco-delgado',
      comment: 'La web solo usa la API pública de la consola (@aquadam/consola), nunca sus archivos internos ni el dominio de la API.',
      severity: 'error',
      from: { path: '^apps/web/src/' },
      to: { path: ['^packages/consola/src/(?!index\.ts$)', '^apps/api/'] },
    },
    {
      name: 'sin-ciclos',
      severity: 'error',
      from: {},
      to: { circular: true },
    },
  ],
  options: {
    // Al revisar una app no se entra a la consola: tiene su propia pasada con su tsconfig (alias @dominio/*).
    doNotFollow: { path: tsconfig[0] === 'apps' && tsconfig[1] !== 'api' ? ['node_modules', '^packages/consola/'] : 'node_modules' },
    // Ruta construida desde la carpeta de este archivo (sirve en cualquier equipo y en CI):
    // en Windows TypeScript no encuentra los archivos de `include` si recibe la ruta relativa.
    tsConfig: { fileName: path.join(__dirname, ...tsconfig, 'tsconfig.json') },
    exclude: { path: '__tests__' },
  },
};
