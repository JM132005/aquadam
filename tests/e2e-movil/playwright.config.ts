import { defineConfig, devices } from '@playwright/test';

/**
 * Pruebas e2e de la APP MÓVIL (M1, ADR-09): la consola completa dentro del marco Ionic, en un Pixel 7.
 * Corren contra `ionic serve` en modo demo (adaptadores mock con el dominio real), sin backend.
 * La evidencia queda en docs/evidencias/e2e-movil/<versión>/ (E2E_VERSION=vX.Y.Z; sin ella, `local`, que no se versiona).
 */
export default defineConfig({
  testDir: './specs',
  timeout: 120_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { outputFolder: 'playwright-report', open: 'never' }], ['junit', { outputFile: 'test-results/junit-e2e-movil.xml' }]],
  use: {
    baseURL: 'http://localhost:8100',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    locale: 'es-EC',
    timezoneId: 'America/Guayaquil',
  },
  projects: [{ name: 'pixel-7', use: { ...devices['Pixel 7'] } }],
  webServer: {
    command: 'pnpm --filter @aquadam/mobile dev --no-open',
    url: 'http://localhost:8100',
    reuseExistingServer: !process.env.CI,
    timeout: 240_000,
  },
});
