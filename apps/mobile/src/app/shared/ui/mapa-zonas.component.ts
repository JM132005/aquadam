import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, effect, inject, input, output, viewChild } from '@angular/core';
import * as L from 'leaflet';
import type { ZonaPublica } from '../../core/ports';

/**
 * Mapa de zonas de riesgo (Leaflet + OpenStreetMap, ADR-08), con la misma codificación que la web:
 * relleno por alerta (gris sin alerta, naranja emitida, borde rojo evacuación confirmada) y
 * GROSOR del borde por riesgo de la zona. Adaptado al teléfono: se redimensiona al girar la pantalla.
 */
@Component({
  selector: 'aqm-mapa-zonas',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div #mapa class="mapa" [style.height.px]="alto()" role="region" aria-label="Mapa de zonas de riesgo"></div>
    <ul class="leyenda">
      <li><span class="m gris"></span>Sin alerta</li>
      <li><span class="m serio"></span>Alerta emitida</li>
      <li><span class="m conf"></span>Evacuación confirmada</li>
      <li><span class="m grueso"></span>Borde grueso: riesgo alto</li>
    </ul>`,
  styles: `
    :host { display:block; }
    .mapa { width:100%; border-radius:var(--radio); border:1px solid var(--linea); }
    .leyenda { list-style:none; display:flex; flex-wrap:wrap; gap:6px 12px; padding:8px 0 0; margin:0; font-size:var(--t-xs); color:var(--tinta-2); }
    .m { display:inline-block; width:14px; height:10px; margin-right:5px; vertical-align:middle; border:1px solid var(--tinta-3); }
    .gris { background:#9aa3a1; } .serio { background:var(--serio); } .conf { background:#9aa3a1; border:2px solid var(--critico); }
    .grueso { background:transparent; border:3px solid var(--tinta-2); }
  `,
})
export class MapaZonasComponent {
  readonly zonas = input.required<ZonaPublica[]>();
  readonly alto = input(300);
  readonly seleccionada = input<string | null>(null);
  readonly zonaClic = output<string>();

  private readonly contenedor = viewChild.required<ElementRef<HTMLDivElement>>('mapa');
  private mapa: L.Map | null = null;
  private capa: L.GeoJSON | null = null;
  private encuadrado = false;
  private observador: ResizeObserver | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.observador?.disconnect();
      this.mapa?.remove();
    });
    effect(() => {
      const zonas = this.zonas();
      const sel = this.seleccionada();
      this.asegurarMapa();
      this.dibujar(zonas, sel);
    });
  }

  private asegurarMapa() {
    if (this.mapa) return;
    const el = this.contenedor().nativeElement;
    this.mapa = L.map(el, { zoomControl: true, attributionControl: true }).setView([-1.6, -79.8], 10);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 17, attribution: '© OpenStreetMap' }).addTo(this.mapa);
    // Ionic monta la página antes de darle tamaño definitivo (animación de entrada, giro): recalcular.
    this.observador = new ResizeObserver(() => {
      this.mapa?.invalidateSize();
      this.encuadrar();
    });
    this.observador.observe(el);
  }

  private dibujar(zonas: ZonaPublica[], sel: string | null) {
    this.capa?.remove();
    const fc = { type: 'FeatureCollection' as const, features: zonas.map((z) => ({ type: 'Feature' as const, properties: z, geometry: z.geometria })) };
    this.capa = L.geoJSON(fc as never, {
      style: (f) => {
        const z = f?.properties as ZonaPublica;
        const estado = z.alertaActiva?.estado;
        return {
          color: estado === 'CONFIRMADA' ? '#dc3c3d' : z.id === sel ? '#2f5e73' : '#56625f',
          weight: z.nivelRiesgo === 'ALTO' ? 4 : z.nivelRiesgo === 'MEDIO' ? 2.5 : 1.5,
          fillColor: estado === 'EMITIDA' ? '#f18a59' : '#9aa3a1',
          fillOpacity: z.id === sel ? 0.6 : 0.4,
        };
      },
      onEachFeature: (f, layer) => {
        const z = f.properties as ZonaPublica;
        layer.on('click', () => this.zonaClic.emit(z.id));
      },
    }).addTo(this.mapa!);
    this.encuadrar();
  }

  /** Encuadra las zonas una sola vez, cuando el contenedor ya tiene tamaño (con 0 px Leaflet elige el zoom máximo). */
  private encuadrar() {
    const el = this.contenedor().nativeElement;
    if (this.encuadrado || !this.mapa || !this.capa || !this.zonas().length || !el.clientWidth || !el.clientHeight) return;
    this.mapa.invalidateSize();
    this.mapa.fitBounds(this.capa.getBounds(), { padding: [16, 16] });
    this.encuadrado = true;
  }
}
