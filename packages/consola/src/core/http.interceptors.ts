import { HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { CONFIG_CONSOLA } from './config';
import { esUrlDeApi } from './servidor';
import { SesionStore } from './sesion.store';
import { ErrorApp } from './errores';

/** Adjunta el access token (en memoria) y la cookie de refresh solo a la API propia. */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!esUrlDeApi(req.url, inject(CONFIG_CONSOLA).apiUrl)) return next(req);
  const token = inject(SesionStore).token();
  return next(
    req.clone({
      withCredentials: true,
      setHeaders: token ? { Authorization: `Bearer ${token}` } : {},
    }),
  );
};

/**
 * Traduce cualquier error HTTP a ErrorApp (catálogo compartido, RF-09).
 * Un 401 en una ruta que no es de auth significa sesión expirada → al login.
 */
export const erroresInterceptor: HttpInterceptorFn = (req, next) => {
  const sesion = inject(SesionStore);
  return next(req).pipe(
    catchError((e: unknown) => {
      if (e instanceof HttpErrorResponse) {
        if (e.status === 401 && !req.url.includes('/auth/')) void sesion.cerrar('expirada');
        return throwError(() => ErrorApp.desdeApi(e.error, e.status));
      }
      return throwError(() => e);
    }),
  );
};
