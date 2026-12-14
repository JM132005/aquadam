import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Capacitor (ADR-08). Plataforma declarada: Android 10+ (API 29+, RNF-09); iOS no soportado.
 * La carpeta android/ se creó con `pnpm exec cap add android`; el APK de demostración: `pnpm mobile:apk:debug` (raíz).
 */
const config: CapacitorConfig = {
  appId: 'ec.aquadam.control',
  appName: 'AquaDam Control',
  webDir: 'www/browser',
  // allowMixedContent: la app se sirve desde https://localhost y, en el emulador, llama a http://10.0.2.2:3000 (RNF-10).
  // El permiso real de HTTP en claro lo limita network_security_config.xml a 10.0.2.2 y localhost.
  android: { minWebViewVersion: 60, allowMixedContent: true },
};

export default config;
