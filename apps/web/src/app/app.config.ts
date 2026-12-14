import { type ApplicationConfig, provideBrowserGlobalErrorListeners, provideZonelessChangeDetection } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, withComponentInputBinding, withViewTransitions } from '@angular/router';
import { routes } from './app.routes';
import { authInterceptor, configConServidor, erroresInterceptor, proveerConsola } from '@aquadam/consola';
import { environment } from '../environments/environment';

/**
 * Raíz de composición de la web: router, HTTP y la consola compartida (@aquadam/consola, ADR-09) con el ambiente de la web.
 * `servidor` (RNF-10) es la URL del servidor elegida al arrancar (config.json o guardada en el acceso); vacío = misma origen.
 */
export const crearAppConfig = (servidor: string): ApplicationConfig => ({
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    provideRouter(routes, withComponentInputBinding(), withViewTransitions()),
    provideHttpClient(withInterceptors([authInterceptor, erroresInterceptor])),
    ...proveerConsola(configConServidor(environment, servidor)),
  ],
});
