/**
 * Ejecuta el Gradle wrapper de android/ en Windows, macOS o Linux (ADR-08).
 * Uso: node scripts/gradle.mjs assembleDebug
 *
 * Si no hay android/local.properties ni ANDROID_HOME, lo crea apuntando al SDK por defecto de Android Studio
 * (ese archivo es local de cada equipo y está en .gitignore).
 */
import { spawnSync } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const android = join(import.meta.dirname, '..', 'android');
const propiedades = join(android, 'local.properties');

if (!existsSync(propiedades) && !process.env.ANDROID_HOME && !process.env.ANDROID_SDK_ROOT) {
  const sdk =
    process.platform === 'win32'
      ? join(process.env.LOCALAPPDATA ?? join(homedir(), 'AppData', 'Local'), 'Android', 'Sdk')
      : process.platform === 'darwin'
        ? join(homedir(), 'Library', 'Android', 'sdk')
        : join(homedir(), 'Android', 'Sdk');
  if (!existsSync(sdk)) {
    console.error(`No se encontró el Android SDK en ${sdk}. Instale Android Studio o defina ANDROID_HOME.`);
    process.exit(1);
  }
  writeFileSync(propiedades, `sdk.dir=${sdk.replaceAll('\\', '/')}\n`);
  console.log(`android/local.properties creado con sdk.dir=${sdk}`);
}

const wrapper = join(android, process.platform === 'win32' ? 'gradlew.bat' : 'gradlew');
// En Windows un .bat solo se ejecuta a través de cmd (shell); la ruta va entre comillas por si tiene espacios.
const windows = process.platform === 'win32';
const r = spawnSync(windows ? `"${wrapper}"` : wrapper, process.argv.slice(2), { cwd: android, stdio: 'inherit', shell: windows });
process.exit(r.status ?? 1);
