import { inject } from '@angular/core';
import type { Routes } from '@angular/router';
import { exigirPermiso, exigirSesion } from './core/guards';
import { SesionStore } from './core/sesion.store';

/** Página de inicio según rol: el operador no tiene tablero, entra a compuertas. */
const inicioSegunRol = () => (inject(SesionStore).tiene('TABLERO_VER') ? 'tablero' : 'compuertas');

/**
 * Rutas. Cada sección se carga bajo demanda (lazy) y exige su permiso.
 * Los permisos de ruta solo ordenan la navegación: la API vuelve a verificar cada operación.
 */
export const routes: Routes = [
  { path: '', loadComponent: () => import('./features/publico/publico.page').then((m) => m.PublicoPage), title: 'Estado de los embalses · AquaDam' },
  { path: 'acceso', loadComponent: () => import('./features/acceso/login.page').then((m) => m.LoginPage), title: 'Acceso · AquaDam' },
  {
    path: 'consola',
    canActivate: [exigirSesion],
    loadComponent: () => import('./layout/shell.component').then((m) => m.ShellComponent),
    children: [
      { path: '', pathMatch: 'full', redirectTo: inicioSegunRol },
      { path: 'tablero', canActivate: [exigirPermiso('TABLERO_VER')], loadComponent: () => import('./features/tablero/tablero.page').then((m) => m.TableroPage), title: 'Tablero · AquaDam' },
      { path: 'embalses', canActivate: [exigirPermiso('LECTURAS_VER')], loadComponent: () => import('./features/embalses/embalses.page').then((m) => m.EmbalsesPage), title: 'Embalses · AquaDam' },
      { path: 'embalses/:id', canActivate: [exigirPermiso('LECTURAS_VER')], loadComponent: () => import('./features/embalses/embalses.page').then((m) => m.EmbalsesPage), title: 'Embalses · AquaDam' },
      { path: 'compuertas', canActivate: [exigirPermiso('LECTURAS_VER')], loadComponent: () => import('./features/compuertas/compuertas.page').then((m) => m.CompuertasPage), title: 'Compuertas · AquaDam' },
      { path: 'maniobras', canActivate: [exigirPermiso('TABLERO_VER')], loadComponent: () => import('./features/maniobras/maniobras.page').then((m) => m.ManiobrasPage), title: 'Maniobras · AquaDam' },
      { path: 'simulacion', canActivate: [exigirPermiso('MANIOBRA_SIMULAR')], loadComponent: () => import('./features/simulacion/simulacion.page').then((m) => m.SimulacionPage), title: 'Simulación · AquaDam' },
      { path: 'alertas', canActivate: [exigirPermiso('ALERTA_VER')], loadComponent: () => import('./features/alertas/alertas.page').then((m) => m.AlertasPage), title: 'Alertas · AquaDam' },
      { path: 'indicadores', canActivate: [exigirPermiso('INDICADORES_VER')], loadComponent: () => import('./features/indicadores/indicadores.page').then((m) => m.IndicadoresPage), title: 'Indicadores · AquaDam' },
      { path: 'usuarios', canActivate: [exigirPermiso('USUARIOS_GESTIONAR')], loadComponent: () => import('./features/usuarios/usuarios.page').then((m) => m.UsuariosPage), title: 'Usuarios · AquaDam' },
      { path: 'auditoria', canActivate: [exigirPermiso('AUDITORIA_VER')], loadComponent: () => import('./features/auditoria/auditoria.page').then((m) => m.AuditoriaPage), title: 'Auditoría · AquaDam' },
      { path: 'sin-permiso', loadComponent: () => import('./features/sin-permiso.page').then((m) => m.SinPermisoPage), title: 'Sin permiso · AquaDam' },
    ],
  },
  { path: '**', redirectTo: '' },
];
