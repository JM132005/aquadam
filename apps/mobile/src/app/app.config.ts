import { type ApplicationConfig, provideBrowserGlobalErrorListeners, provideZoneChangeDetection } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { PreloadAllModules, provideRouter, withPreloading } from '@angular/router';
import { provideIonicAngular } from '@ionic/angular/standalone';
import { routes } from './app.routes';
import { authInterceptor, erroresInterceptor } from './core/http.interceptors';
import { proveerAdaptadores } from './infrastructure/providers';

/**
 * Raíz de composición de la app móvil. A diferencia de la web (zoneless), aquí se usa Zone.js:
 * @ionic/angular 8 lo declara como dependencia y sus componentes dependen de él para detectar cambios.
 */
export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideIonicAngular({ mode: 'md' }),
    provideRouter(routes, withPreloading(PreloadAllModules)),
    provideHttpClient(withInterceptors([authInterceptor, erroresInterceptor])),
    ...proveerAdaptadores(),
  ],
};
