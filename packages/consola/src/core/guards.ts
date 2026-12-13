import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';
import type { Permiso } from '@aquadam/contracts';
import { SesionStore } from './sesion.store';

/** Exige sesión. Si no la hay, intenta restaurarla con el refresh token antes de mandar al login. */
export const exigirSesion: CanActivateFn = async (_r, estado) => {
  const sesion = inject(SesionStore);
  const router = inject(Router);
  if (sesion.autenticado() || (await sesion.restaurar())) return true;
  return router.createUrlTree(['/acceso'], { queryParams: { volver: estado.url } });
};

/**
 * Exige permisos para entrar a una ruta. Es solo navegación: el backend vuelve a verificar
 * cada operación (14.6: "no únicamente ocultarse en la interfaz").
 */
export const exigirPermiso =
  (...permisos: Permiso[]): CanActivateFn =>
  () => {
    const sesion = inject(SesionStore);
    return sesion.tiene(...permisos) ? true : inject(Router).createUrlTree(['/consola/sin-permiso']);
  };
