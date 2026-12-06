import type { Routes } from '@angular/router';

/** Rutas de M0: portal público y acceso. Las del ciudadano (M1–M2) y del operador (M3) se agregan en su incremento. */
export const routes: Routes = [
  { path: '', loadComponent: () => import('./features/publico/publico.page').then((m) => m.PublicoPage), title: 'Estado de los embalses · AquaDam' },
  { path: 'acceso', loadComponent: () => import('./features/acceso/login.page').then((m) => m.LoginPage), title: 'Acceso · AquaDam' },
  { path: '**', redirectTo: '' },
];
