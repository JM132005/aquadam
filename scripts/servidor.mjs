#!/usr/bin/env node
/**
 * `pnpm servidor` — enciende TODO con un comando y deja una sola dirección pública (RNF-10, RNF-11):
 *   compila la web → Docker Compose (nginx + API + PostgreSQL/PostGIS + simulador) → espera /health/ready
 *   → abre un túnel de cloudflared hacia nginx → muestra la URL grande + QR y la guarda en .servidor-url.
 * Ctrl+C lo detiene todo de forma ordenada. Los registros quedan en reports/servidor/ (no llenan la pantalla).
 * Opciones: --sin-web (no recompilar la web) · --sin-tunel (solo local, http://localhost:8080) · --limpiar (borra la BD del servidor al salir).
 */
import { execSync, spawn, spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createWriteStream, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const ENV_ARCHIVO = join(RAIZ, '.servidor.env');
const URL_ARCHIVO = join(RAIZ, '.servidor-url');
const LOGS = join(RAIZ, 'reports', 'servidor');
const COMPOSE = join(RAIZ, 'infra', 'compose.servidor.yml');
const PUERTO = 8080;
const args = new Set(process.argv.slice(2));
const base = ['compose', '-p', 'aquadam-servidor', '-f', COMPOSE, '--env-file', ENV_ARCHIVO];

const dicen = (t) => console.log(t);
const falla = (t) => { console.error(`\n✘ ${t}\n`); process.exit(1); };
const paso = (t) => dicen(`\n▶ ${t}`);

// ── 1. Requisitos: Docker y cloudflared, con mensajes simples ───────────────────────────────────
function comando(cmd, args2 = ['--version']) {
  return spawnSync(cmd, args2, { encoding: 'utf8', windowsHide: true }).status === 0;
}
if (!comando('docker')) falla('Falta Docker. Instale «Docker Desktop» (https://www.docker.com/products/docker-desktop) y vuelva a ejecutar pnpm servidor.');
if (spawnSync('docker', ['info'], { encoding: 'utf8', windowsHide: true }).status !== 0) {
  falla('Docker está instalado pero apagado. Abra «Docker Desktop», espere a que diga «Engine running» y vuelva a ejecutar pnpm servidor.');
}

function buscarCloudflared() {
  if (comando('cloudflared')) return 'cloudflared';
  const candidatos = [
    'C:\\Program Files (x86)\\cloudflared\\cloudflared.exe',
    'C:\\Program Files\\cloudflared\\cloudflared.exe',
    join(process.env.LOCALAPPDATA ?? '', 'Microsoft', 'WinGet', 'Links', 'cloudflared.exe'),
  ];
  return candidatos.find((c) => existsSync(c)) ?? null;
}
const cloudflared = args.has('--sin-tunel') ? null : buscarCloudflared();
if (!args.has('--sin-tunel') && !cloudflared) {
  falla('Falta cloudflared (crea la dirección pública). Instálelo con:  winget install --id Cloudflare.cloudflared -e\nLuego cierre y abra la terminal. Para probar solo en este equipo: pnpm servidor --sin-tunel');
}

// ── 2. Secretos locales: se crean una vez y se reutilizan (la BD del servidor guarda la clave) ──
mkdirSync(LOGS, { recursive: true });
if (!existsSync(ENV_ARCHIVO)) {
  const hex = (n) => randomBytes(n).toString('hex');
  writeFileSync(ENV_ARCHIVO, [
    '# Generado por pnpm servidor. NO se versiona. Bórrelo junto con el volumen para empezar de cero.',
    `DB_PASSWORD=${hex(16)}`,
    `JWT_ACCESS_SECRET=${hex(32)}`,
    `INGEST_HMAC_SECRET=${hex(16)}`,
    `ACTUATOR_HMAC_SECRET=${hex(16)}`,
    'SEED_PASSWORD=AquaDam-demo-2026',
    '# Duración de la sesión de acceso en segundos (60–3600). Para pruebas: 3600.',
    'JWT_ACCESS_TTL_SECONDS=3600',
    '',
  ].join('\n'), { mode: 0o600 });
  dicen('✔ Secretos locales creados en .servidor.env (no se suben a git).');
}

// ── 3. Web compilada ──────────────────────────────────────────────────────────────────────────
if (!args.has('--sin-web') || !existsSync(join(RAIZ, 'apps', 'web', 'dist', 'web', 'browser', 'index.html'))) {
  paso('Compilando la web (unos 30–60 s)…');
  try {
    const r = spawnSync('pnpm --filter @aquadam/contracts build && pnpm --filter @aquadam/web build', { cwd: RAIZ, shell: true, encoding: 'utf8' });
    writeFileSync(join(LOGS, 'build-web.log'), `${r.stdout ?? ''}\n${r.stderr ?? ''}`);
    if (r.status !== 0) falla('No se pudo compilar la web. Detalle en reports/servidor/build-web.log');
  } catch (e) { falla(`No se pudo compilar la web: ${e.message}`); }
}

// ── 4. Compose ────────────────────────────────────────────────────────────────────────────────
let tunel = null;
let apagando = false;
async function apagar(codigo = 0) {
  if (apagando) return;
  apagando = true;
  dicen('\n■ Deteniendo todo…');
  try { tunel?.kill(); } catch { /* ya terminó */ }
  const abajo = args.has('--limpiar') ? ['down', '-v'] : ['down'];
  spawnSync('docker', [...base, ...abajo], { stdio: 'ignore', windowsHide: true });
  rmSync(URL_ARCHIVO, { force: true });
  dicen('✔ Detenido. (Los datos se conservan; use --limpiar para borrarlos.)');
  process.exit(codigo);
}
process.on('SIGINT', () => void apagar());
process.on('SIGTERM', () => void apagar());

paso('Levantando nginx + API + base de datos + simulador (la primera vez construye imágenes: varios minutos)…');
const up = spawnSync('docker', [...base, 'up', '-d', '--build'], { cwd: RAIZ, encoding: 'utf8', windowsHide: true });
writeFileSync(join(LOGS, 'compose-up.log'), `${up.stdout ?? ''}\n${up.stderr ?? ''}`);
if (up.status !== 0) falla('Docker Compose no pudo levantar los servicios. Detalle en reports/servidor/compose-up.log (últimas líneas abajo).\n' + (up.stderr ?? '').split('\n').slice(-8).join('\n'));
const logs = spawn('docker', [...base, 'logs', '-f', '--no-color'], { windowsHide: true });
const archivoLogs = createWriteStream(join(LOGS, 'servicios.log'), { flags: 'a' });
logs.stdout.pipe(archivoLogs); logs.stderr.pipe(archivoLogs);

// ── 5. Esperar /health/ready ──────────────────────────────────────────────────────────────────
paso('Esperando a que el servidor responda…');
async function listo() {
  try {
    const r = await fetch(`http://localhost:${PUERTO}/health/ready`, { signal: AbortSignal.timeout(4000) });
    const c = await r.json();
    return typeof c?.estado === 'string'; // OK o DEGRADADO (el actuador tarda unos segundos en responder)
  } catch { return false; }
}
const limite = Date.now() + 5 * 60_000;
while (!(await listo())) {
  if (Date.now() > limite) { await apagar(1); }
  await new Promise((r) => setTimeout(r, 2500));
}
dicen(`✔ Servidor listo en http://localhost:${PUERTO}`);

// ── 6. Túnel ──────────────────────────────────────────────────────────────────────────────────
let publica = `http://localhost:${PUERTO}`;
if (cloudflared) {
  paso('Abriendo el túnel de cloudflared…');
  const salida = createWriteStream(join(LOGS, 'cloudflared.log'), { flags: 'a' });
  tunel = spawn(cloudflared, ['tunnel', '--no-autoupdate', '--url', `http://localhost:${PUERTO}`], { windowsHide: true });
  const url = await new Promise((resolve) => {
    const t = setTimeout(() => resolve(null), 60_000);
    const mirar = (b) => { salida.write(b); const m = /https:\/\/[a-z0-9-]+\.trycloudflare\.com/.exec(String(b)); if (m) { clearTimeout(t); resolve(m[0]); } };
    tunel.stdout.on('data', mirar); tunel.stderr.on('data', mirar);
    tunel.on('exit', () => resolve(null));
  });
  if (!url) { dicen('✘ cloudflared no entregó una dirección. Revise reports/servidor/cloudflared.log. El servidor sigue disponible solo en este equipo.'); }
  else publica = url;
  tunel?.on('exit', () => { if (!apagando) dicen('⚠ El túnel se cerró. La dirección pública ya no funciona; reinicie pnpm servidor.'); });
}
writeFileSync(URL_ARCHIVO, `${publica}\n`);

// ── 7. Resultado ──────────────────────────────────────────────────────────────────────────────
const linea = '═'.repeat(Math.max(publica.length + 6, 50));
dicen(`\n${linea}\n\n     ${publica}\n\n${linea}`);
try {
  const qr = createRequire(import.meta.url)('qrcode-terminal');
  qr.generate(publica, { small: true });
} catch { /* el QR es opcional */ }
dicen(`
  Web:         abra la dirección de arriba en el navegador.
  App móvil:   Acceso del personal → Servidor → pegue la dirección → «Probar conexión» → «Guardar y recargar».
  Usuarios:    mvera@aquadam.local · admin@aquadam.local · dchavez@aquadam.local (clave en .servidor.env, SEED_PASSWORD)
  Guardada en: .servidor-url      Registros: reports/servidor/
  La dirección cambia cada vez que se reinicia el túnel.
  Para detener todo: Ctrl+C
`);
await new Promise(() => {}); // queda en primer plano hasta Ctrl+C
