import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Capacitor (ADR-08). Plataforma declarada: Android 10+ (API 29+, RNF-09); iOS no soportado.
 * La carpeta android/ se crea en M4 con `pnpm exec cap add android` (requiere Android SDK).
 */
const config: CapacitorConfig = {
  appId: 'ec.aquadam.control',
  appName: 'AquaDam',
  webDir: 'www/browser',
  android: { minWebViewVersion: 60 },
};

export default config;
