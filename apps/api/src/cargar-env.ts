/**
 * Carga variables desde apps/api/.env (o el .env de la raíz) ANTES de importar el resto de la app,
 * porque algunos decoradores leen process.env al cargarse. Usa la función nativa de Node 22,
 * sin dependencias. En Docker las variables llegan por el entorno y no hace falta archivo.
 */
for (const archivo of ['.env', '../../.env']) {
  try {
    process.loadEnvFile(archivo);
    break;
  } catch {
    /* el archivo no existe: se prueba el siguiente */
  }
}
