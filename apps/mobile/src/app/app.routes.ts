import type { Routes } from '@angular/router';
import { exigirSesion, rutasConsola, rutasPublicas } from '@aquadam/consola';

/**
 * Rutas del móvil: marco Ionic (ADR-09). Las vistas son las MISMAS de la web (@aquadam/consola);
 * aquí solo se decide el marco que las envuelve: menú lateral y barra de alarmas para la consola,
 * contenido desplazable para el portal público y el acceso.
 */
export const routes: Routes = [
  {
    path: 'consola',
    canActivate: [exigirSesion],
    loadComponent: () => import('./layout/shell-movil.component').then((m) => m.ShellMovilComponent),
    children: rutasConsola,
  },
  {
    path: '',
    loadComponent: () => import('./layout/marco-publico.component').then((m) => m.MarcoPublicoComponent),
    children: rutasPublicas,
  },
  { path: '**', redirectTo: '' },
];
