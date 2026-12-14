/**
 * API pública de @aquadam/consola (ADR-09): lo que necesita un MARCO (web o móvil) para montar la consola.
 * Las páginas se cargan por las rutas (`rutasConsola`, `rutasPublicas`), no se importan una por una.
 */
export * from './core/config';
export * from './core/servidor';
export * from './core/ports';
export * from './core/errores';
export { SesionStore } from './core/sesion.store';
export { exigirSesion, exigirPermiso } from './core/guards';
export { authInterceptor, erroresInterceptor } from './core/http.interceptors';
export { TemaService } from './core/tema.service';
export { TrazaService, ReqDirective } from './core/traza';
export { AvisosService } from './core/avisos.service';
export { ConsolaStore } from './application/consola.store';
export { proveerConsola, proveerAdaptadores } from './infrastructure/providers';
export { ControlCaosComponent } from './infrastructure/mock/control-caos.component';
export { IconoComponent } from './shared/ui/icono.component';
export { EstadoComponent } from './shared/ui/estado.component';
export { EtiquetaPipe, HaceCuantoPipe, NumPipe, ETIQUETAS } from './shared/formato';
export { rutasConsola, rutasPublicas, inicioSegunRol, MENU_CONSOLA, type EntradaMenu } from './rutas';
export { OrigenDatosComponent } from './shared/ui/origen-datos.component';
