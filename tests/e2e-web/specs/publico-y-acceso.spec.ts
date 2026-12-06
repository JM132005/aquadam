import { expect, test } from '@playwright/test';
import { CLAVE_DEMO, entrar, evidencia } from '../evidencia';

test.describe('Portal público y acceso', () => {
  test('[TC-900][RF-11][RNF-08] el visitante ve el semáforo de cada embalse sin iniciar sesión @responsive', async ({ page }, info) => {
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Estado de los embalses' })).toBeVisible();
    await expect(page.locator('[data-embalse]')).toHaveCount(2);
    await expect(page.locator('[data-embalse="Embalse Río Claro"]')).toContainText(/Normal|Vigilancia|Alerta|Emergencia/);
    await evidencia(page, info, 'RF-11', 'semaforo-publico');
  });

  test('[TC-901][RF-01] inicio de sesión correcto lleva a la consola', async ({ page }, info) => {
    await entrar(page, 'mvera@aquadam.local');
    await expect(page.getByRole('heading', { name: 'Tablero de operación' })).toBeVisible();
    await evidencia(page, info, 'RF-12', 'tablero-tras-login');
  });

  test('[TC-902][RF-01] credenciales erróneas muestran un mensaje que no revela si el correo existe', async ({ page }, info) => {
    await page.goto('/acceso');
    for (const email of ['mvera@aquadam.local', 'noexiste@aquadam.local']) {
      await page.getByLabel('Correo institucional').fill(email);
      await page.getByLabel('Contraseña').fill('incorrecta-123');
      await page.getByRole('button', { name: 'Iniciar sesión' }).click();
      await expect(page.getByRole('alert')).toHaveText('Correo o contraseña incorrectos.');
    }
    await evidencia(page, info, 'RF-01', 'mensaje-generico');
  });

  test('[TC-903][RF-02] el operador no ve opciones de administración y la URL directa queda bloqueada', async ({ page }, info) => {
    await entrar(page, 'dchavez@aquadam.local');
    const nav = page.getByRole('navigation', { name: 'Navegación principal' });
    await expect(nav.getByRole('link', { name: 'Usuarios' })).toHaveCount(0);
    await expect(nav.getByRole('link', { name: 'Tablero' })).toHaveCount(0);
    // Navegación interna a la URL (sin recargar): el guard de permisos debe impedir la entrada.
    await page.evaluate(() => {
      history.pushState({}, '', '/consola/usuarios');
      dispatchEvent(new PopStateEvent('popstate'));
    });
    await expect(page).toHaveURL(/sin-permiso/);
    await expect(page.getByRole('heading', { name: 'Esta sección no está disponible para su rol' })).toBeVisible();
    await evidencia(page, info, 'RF-02', 'operador-sin-usuarios');
  });

  test('[TC-904][RN-11] cinco intentos fallidos bloquean la cuenta', async ({ page }, info) => {
    await page.goto('/acceso');
    for (let i = 0; i < 5; i++) {
      await page.getByLabel('Correo institucional').fill('lparedes@aquadam.local');
      await page.getByLabel('Contraseña').fill('mala-' + i);
      await page.getByRole('button', { name: 'Iniciar sesión' }).click();
      await expect(page.getByRole('alert')).toBeVisible();
    }
    await page.getByLabel('Contraseña').fill(CLAVE_DEMO);
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();
    await expect(page.getByRole('alert')).toContainText('bloqueada temporalmente');
    await evidencia(page, info, 'RN-11', 'cuenta-bloqueada');
  });
});
