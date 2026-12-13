import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * Iconos de línea, dibujados a mano para esta interfaz (sin librerías externas).
 * Trazo de 1.75 px en una cuadrícula de 24: legibles a 16–20 px.
 */
const RUTAS: Record<string, string> = {
  tablero: 'M3 3h7v9H3zM14 3h7v5h-7zM14 12h7v9h-7zM3 16h7v5H3z',
  presa: 'M3 20h18M6 20V8l5-3v15M11 10h8M11 14h8',
  compuerta: 'M5 3v18M19 3v18M5 9h14M8 9v6h8V9',
  maniobra: 'M4 12h10M10 6l6 6-6 6M20 4v16',
  ola: 'M2 15c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2M2 19c2.5 0 2.5-2 5-2s2.5 2 5 2 2.5-2 5-2 2.5 2 5 2M12 3v7M9 7l3 3 3-3',
  alerta: 'M12 3 2 20h20L12 3zM12 10v4M12 17h.01',
  usuarios: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21v-1a6 6 0 0 1 12 0v1M16 3.5a4 4 0 0 1 0 7.5M22 21v-1a6 6 0 0 0-4-5.6',
  auditoria: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5',
  indicadores: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  mapa: 'M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14',
  salir: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10',
  luna: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z',
  sol: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4',
  traza: 'M4 6h4M4 12h4M4 18h4M12 6h8M12 12h8M12 18h8',
  critico: 'M12 2 22 20H2L12 2zM12 9v5M12 17h.01',
  serio: 'M12 2l10 10-10 10L2 12 12 2zM12 8v5M12 16h.01',
  advertencia: 'M4 4h16v16H4zM12 8v5M12 16h.01',
  ok: 'M5 12l4 4 10-10',
  normal: 'M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z',
  cerrar: 'M6 6l12 12M18 6 6 18',
  descargar: 'M12 3v12M7 10l5 5 5-5M4 21h16',
  buscar: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-5-5',
  flecha: 'M9 6l6 6-6 6',
  sensor: 'M12 13a1 1 0 1 0 0-2 1 1 0 0 0 0 2zM8 8a6 6 0 0 0 0 8M16 8a6 6 0 0 1 0 8M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14',
  candado: 'M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4',
  reloj: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2',
  menu: 'M3 6h18M3 12h18M3 18h18',
  rayo: 'M13 2 4 14h7l-1 8 9-12h-7l1-8z',
};

@Component({
  selector: 'aq-icono',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<svg [attr.width]="tam()" [attr.height]="tam()" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path [attr.d]="d()" /></svg>`,
  styles: [':host{display:inline-flex;line-height:0}'],
})
export class IconoComponent {
  readonly nombre = input.required<string>();
  readonly tam = input(18);
  protected readonly d = computed(() => RUTAS[this.nombre()] ?? RUTAS['normal']);
}
