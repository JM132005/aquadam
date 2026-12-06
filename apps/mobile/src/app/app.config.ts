import { type ApplicationConfig, provideBrowserGlobalErrorListeners, provideZoneChangeDetection } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular/standalone';
import { authInterceptor, erroresInterceptor } from '@aquadam/consola';
import { routes } from './app.routes';
import { clienteMovilInterceptor } from './infrastructure/http/auth-movil.adapter';
import { proveerAdaptadores } from './infrastructure/providers';
import { environment } from '../environments/environment';

/**
 * Raíz de composición de la app móvil: marco Ionic + la consola compartida (@aquadam/consola, ADR-09).
 * Zone.js (no zoneless como la web): @ionic/angular 8 lo exige; las páginas de la consola funcionan igual
 * porque usan signals.
 */
export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideIonicAngular({ mode: 'md' }),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withInterceptors([clienteMovilInterceptor, authInterceptor, erroresInterceptor])),
    ...proveerAdaptadores(environment),
  ],
};
