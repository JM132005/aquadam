import { join } from 'node:path';

/**
 * Carga variables desde apps/api/.env (o el .env de la raíz) ANTES de importar el resto de la app,
 * porque algunos decoradores leen process.env al cargarse. Usa la función nativa de Node 22,
 * sin dependencias. En Docker las variables llegan por el entorno y no hace falta archivo.
 *
 * Las rutas se construyen desde la carpeta de este archivo (src/ en desarrollo, dist/ compilado),
 * no desde la carpeta donde se arranca el proceso: así funciona igual desde apps/api o desde la raíz.
 * Si una variable ya existe en el entorno, process.loadEnvFile no la reemplaza.
 */
const CANDIDATOS = [
  join(__dirname, '..', '.env'), // apps/api/.env
  join(__dirname, '..', '..', '..', '.env'), // .env de la raíz del monorepo
];

for (const archivo of CANDIDATOS) {
  try {
    process.loadEnvFile(archivo);
    break;
  } catch (e) {
    // Solo se ignora "el archivo no existe"; un .env mal escrito debe detener el arranque.
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e;
  }
}
