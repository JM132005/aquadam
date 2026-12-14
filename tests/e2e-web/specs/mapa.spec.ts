import { expect, test } from '@playwright/test';
import { entrar, evidencia } from '../evidencia';

test.describe('Mapa de sitios', () => {
  test('[TC-1001][RF-11][RF-12] el mapa dibuja los sitios con su semáforo y al hacer clic abre la ventanita con "Ver detalle"', async ({ page }, info) => {
    await entrar(page, 'mvera@aquadam.local');
    await page.getByRole('link', { name: 'Mapa de sitios' }).click();
    await expect(page).toHaveURL(/\/consola\/mapa/);

    // Los dos embalses del demo aparecen como marcadores, con un estado de semáforo (o gris si no hay datos).
    const pines = page.locator('.aq-pin');
    await expect(pines).toHaveCount(2);
    await expect(pines.first()).toHaveAttribute('data-estado', /VERDE|AMARILLO|NARANJA|ROJO|SIN_DATOS/);
    await expect(page.getByRole('group', { name: 'Leyenda y filtro por estado' })).toBeVisible();

    await pines.first().click();
    const ventana = page.locator('.leaflet-popup');
    await expect(ventana).toBeVisible();
    await expect(ventana).toContainText(/Nivel/);
    await expect(ventana).toContainText(/Compuertas/);
    await expect(ventana).toContainText(/Última lectura/);
    await evidencia(page, info, 'RF-11', 'mapa-sitios-ventanita', 'main');

    await ventana.getByRole('button', { name: 'Ver detalle' }).click();
    await expect(page).toHaveURL(/\/consola\/embalses\/.+/);
  });

  test('[TC-1002][RF-12] el filtro por estado oculta sitios y la lista lleva al sitio elegido', async ({ page }) => {
    await entrar(page, 'mvera@aquadam.local');
    await page.getByRole('link', { name: 'Mapa de sitios' }).click();
    await expect(page.locator('.aq-pin')).toHaveCount(2);

    // Filtrar por un estado que ningún sitio tiene deja el mapa vacío y la lista lo explica.
    const estados = await page.locator('.aq-pin').evaluateAll((els) => els.map((e) => e.getAttribute('data-estado')));
    const ausente = ['ROJO', 'NARANJA', 'AMARILLO', 'VERDE'].find((x) => !estados.includes(x))!;
    await page.locator(`.chip[data-estado="${ausente}"]`).click();
    await expect(page.locator('.aq-pin')).toHaveCount(0);
    await page.locator(`.chip[data-estado="${ausente}"]`).click();
    await expect(page.locator('.aq-pin')).toHaveCount(2);

    // Tocar un sitio de la lista abre su ventanita.
    await page.locator('.lista button').first().click();
    await expect(page.locator('.leaflet-popup')).toBeVisible();
  });
});
