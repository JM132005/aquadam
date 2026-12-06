import { HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { SesionStore } from './sesion.store';
import { ErrorApp } from './errores';

/**
 * Adjunta el access token (en memoria) solo a la API propia. A diferencia de la web no se usan
 * cookies: el teléfono se identifica con `X-Cliente: movil` y envía el refresh en el cuerpo (A1, M1).
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith('/api/')) return next(req);
  const token = inject(SesionStore).token();
  return next(req.clone({ setHeaders: { 'X-Cliente': 'movil', ...(token ? { Authorization: `Bearer ${token}` } : {}) } }));
};

/**
 * Traduce cualquier error HTTP a ErrorApp (catálogo compartido, RF-09).
 * Un 401 fuera de /auth/ significa sesión expirada → al acceso.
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
