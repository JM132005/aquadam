import { type ApplicationConfig, provideBrowserGlobalErrorListeners, provideZonelessChangeDetection } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, withComponentInputBinding, withViewTransitions } from '@angular/router';
import { routes } from './app.routes';
import { authInterceptor, erroresInterceptor } from './core/http.interceptors';
import { proveerAdaptadores } from './infrastructure/providers';

/** Raíz de composición del cliente: router, HTTP y adaptadores de los puertos. */
export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    provideRouter(routes, withComponentInputBinding(), withViewTransitions()),
    provideHttpClient(withInterceptors([authInterceptor, erroresInterceptor])),
    ...proveerAdaptadores(),
  ],
};
