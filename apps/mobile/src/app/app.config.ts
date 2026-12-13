import { type ApplicationConfig, provideBrowserGlobalErrorListeners, provideZoneChangeDetection } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular/standalone';
import { authInterceptor, configConServidor, erroresInterceptor } from '@aquadam/consola';
import { routes } from './app.routes';
import { clienteMovilInterceptor } from './infrastructure/http/auth-movil.adapter';
import { proveerAdaptadores } from './infrastructure/providers';
import { environment } from '../environments/environment';

/**
 * Raíz de composición de la app móvil: marco Ionic + la consola compartida (@aquadam/consola, ADR-09).
 * Zone.js (no zoneless como la web): @ionic/angular 8 lo exige; las páginas de la consola funcionan igual
 * porque usan signals.
 * `servidor` (RNF-10): URL del servidor elegida al arrancar (config.json, APK compilado con AQUADAM_SERVER_URL o la
 * guardada en el acceso); vacío = la origen de la app (modo demo o proxy de desarrollo).
 */
export const crearAppConfig = (servidor: string): ApplicationConfig => ({
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideIonicAngular({ mode: 'md' }),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withInterceptors([clienteMovilInterceptor, authInterceptor, erroresInterceptor])),
    ...proveerAdaptadores(configConServidor(environment, servidor)),
  ],
});
