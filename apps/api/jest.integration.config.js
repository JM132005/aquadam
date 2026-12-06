/**
 * Pruebas de integración de adaptadores (Prisma contra PostgreSQL real, controladores con supertest).
 * Requieren DATABASE_URL de pruebas (infra/compose.test.yml o el servicio de CI).
 */
module.exports = {
  rootDir: 'src',
  testRegex: '__tests__/infrastructure/.*\\.int-spec\\.ts$',
  transform: { '^.+\\.ts$': ['ts-jest', { tsconfig: { experimentalDecorators: true, emitDecoratorMetadata: true } }] },
  testEnvironment: 'node',
  reporters: ['default', ['jest-junit', { outputDirectory: 'reports', outputName: 'junit-integracion.xml' }]],
};
