import { appendFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, type Page, type TestInfo } from '@playwright/test';

const VERSION = process.env.E2E_VERSION ?? 'local';
// Playwright carga este archivo como CommonJS: se usa la carpeta desde donde se ejecuta `pnpm test:e2e` (la raíz).
const DIR = join(process.cwd(), 'docs', 'evidencias', 'e2e', VERSION.replace(/[^\w.@-]/g, '_'));
/**
 * Evidencia CONTEXTUALIZADA (regla de validez 12): captura del elemento marcado con data-req,
 * nombre de archivo con el ID del requisito y un índice JSONL con versión, navegador, prueba y resultado.
 * Así cada captura queda vinculada al requisito y a la versión evaluada.
 */
export async function evidencia(page: Page, info: TestInfo, req: string, nombre: string, selector?: string) {
  mkdirSync(DIR, { recursive: true });
  const archivo = `${req}__${nombre}__${info.project.name}.png`.replace(/\s+/g, '-');
  const destino = join(DIR, archivo);
  const objetivo = selector ? page.locator(selector).first() : page.locator(`[data-req*="${req}"]`).first();
  if (await objetivo.count()) await objetivo.screenshot({ path: destino });
  else await page.screenshot({ path: destino, fullPage: true });
  await info.attach(`${req} · ${nombre}`, { path: destino, contentType: 'image/png' });
  appendFileSync(
    join(DIR, 'indice.jsonl'),
    JSON.stringify({
      requisito: req,
      prueba: info.title,
      navegador: info.project.name,
      version: VERSION,
      ambiente: 'web-mock',
      url: page.url(),
      archivo,
      fecha: new Date().toISOString(),
    }) + '\n',
  );
}

export const CLAVE_DEMO = 'AquaDam-demo-2026';

export async function entrar(page: Page, email: string) {
  // El modo demo guarda su estado SOLO en memoria: recargar la página lo reinicia.
  // Tras `salir()` ya estamos en /acceso, así que se reutiliza la SPA para conservar
  // la maniobra pendiente entre el ingeniero A y el B (RN-06).
  if (!new URL(page.url(), 'http://x').pathname.startsWith('/acceso')) await page.goto('/acceso');
  await page.getByLabel('Correo institucional').fill(email);
  await page.getByLabel('Contraseña').fill(CLAVE_DEMO);
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await expect(page).toHaveURL(/\/consola/);
}

export async function salir(page: Page) {
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(page).toHaveURL(/\/acceso/);
}

/** Fija el escenario de fallos del modo demo (sin azar) para que las pruebas sean deterministas. */
export async function escenario(page: Page, caos: { actuadorCaido?: boolean; sinAck?: boolean }) {
  await page.evaluate((c) => {
    const demo = (globalThis as unknown as { __aquadamDemo: { caos: { set(v: unknown): void } } }).__aquadamDemo;
    demo.caos.set({ actuadorCaido: false, sinAck: false, determinista: true, ...c });
  }, caos);
}
