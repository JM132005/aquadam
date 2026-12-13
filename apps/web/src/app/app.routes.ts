import type { Routes } from '@angular/router';
import { exigirSesion, rutasConsola, rutasPublicas } from '@aquadam/consola';

/**
 * Rutas de la web: marco delgado (ADR-09). Las vistas vienen de @aquadam/consola;
 * aquí solo se decide el layout de escritorio que las envuelve.
 */
export const routes: Routes = [
  ...rutasPublicas,
  {
    path: 'consola',
    canActivate: [exigirSesion],
    loadComponent: () => import('./layout/shell.component').then((m) => m.ShellComponent),
    children: rutasConsola,
  },
  { path: '**', redirectTo: '' },
];
