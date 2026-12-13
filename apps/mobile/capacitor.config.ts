import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Capacitor (ADR-08). Plataforma declarada: Android 10+ (API 29+, RNF-09); iOS no soportado.
 * La carpeta android/ se creó con `pnpm exec cap add android`; el APK de demostración: `pnpm mobile:apk:debug` (raíz).
 */
const config: CapacitorConfig = {
  appId: 'ec.aquadam.control',
  appName: 'AquaDam Control',
  webDir: 'www/browser',
  android: { minWebViewVersion: 60 },
};

export default config;
