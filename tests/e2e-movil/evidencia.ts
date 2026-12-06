import { appendFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, type Page, type TestInfo } from '@playwright/test';

// Playwright carga este archivo como CommonJS: las rutas parten de la raíz (desde donde se ejecuta `pnpm test:e2e:movil`).
const VERSION = process.env.E2E_VERSION ?? 'local';
const DIR = join(process.cwd(), 'docs', 'evidencias', 'e2e-movil', VERSION.replace(/[^\w.@-]/g, '_'));

/**
 * Evidencia contextualizada (regla de validez 12), igual que la de la web: nombre con el ID del requisito,
 * índice JSONL con versión, dispositivo, prueba y URL. En el teléfono se captura la PANTALLA (lo que ve el usuario).
 */
export async function evidencia(page: Page, info: TestInfo, req: string, nombre: string) {
  mkdirSync(DIR, { recursive: true });
  const archivo = `${req}__${nombre}__${info.project.name}.png`.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, '-');
  const destino = join(DIR, archivo);
  await page.screenshot({ path: destino });
  await info.attach(`${req} · ${nombre}`, { path: destino, contentType: 'image/png' });
  appendFileSync(
    join(DIR, 'indice.jsonl'),
    JSON.stringify({
      requisito: req,
      prueba: info.title,
      dispositivo: info.project.name,
      viewport: page.viewportSize(),
      version: VERSION,
      ambiente: 'movil-mock',
      url: page.url(),
      archivo,
      fecha: new Date().toISOString(),
    }) + '\n',
  );
}

export const CLAVE_DEMO = 'AquaDam-demo-2026';

export async function entrar(page: Page, email: string) {
  // El modo demo guarda su estado SOLO en memoria: no se recarga si ya estamos en /acceso.
  if (!new URL(page.url(), 'http://x').pathname.startsWith('/acceso')) await page.goto('/acceso');
  await page.getByLabel('Correo institucional').fill(email);
  await page.getByLabel('Contraseña').fill(CLAVE_DEMO);
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await expect(page).toHaveURL(/\/consola/);
}

/** Abre el ion-menu y espera a que termine la animación. */
export async function abrirMenu(page: Page) {
  await page.getByRole('button', { name: 'Abrir menú' }).click();
  await expect(page.locator('ion-menu')).toHaveClass(/show-menu/);
  await expect(page.getByRole('navigation', { name: 'Navegación principal' })).toBeInViewport();
}

/** Navega con el menú lateral (como lo haría el usuario) y espera a que se cierre. */
export async function irA(page: Page, texto: string) {
  await abrirMenu(page);
  await page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('link', { name: texto, exact: true }).click();
  await expect(page.locator('ion-menu')).not.toHaveClass(/show-menu/);
}

export async function salir(page: Page) {
  await abrirMenu(page);
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(page).toHaveURL(/\/acceso/);
}

/** En un teléfono la vista no debe desbordar a lo ancho (diseño < 600 px, ADR-09 paso 5). */
export async function sinDesbordeHorizontal(page: Page) {
  const exceso = await page.locator('main.area').evaluate((m) => m.scrollWidth - m.clientWidth);
  expect(exceso, 'la vista se desborda a lo ancho').toBeLessThanOrEqual(1);
}

/** Fija el escenario de fallos del modo demo (sin azar) para que las pruebas sean deterministas. */
export async function escenario(page: Page, caos: { actuadorCaido?: boolean; sinAck?: boolean }) {
  await page.evaluate((c) => {
    const demo = (globalThis as unknown as { __aquadamDemo: { caos: { set(v: unknown): void } } }).__aquadamDemo;
    demo.caos.set({ actuadorCaido: false, sinAck: false, determinista: true, ...c });
  }, caos);
}
