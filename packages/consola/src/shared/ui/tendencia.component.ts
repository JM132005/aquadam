import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { num, hora, fechaHora } from '../formato';

export interface SerieTendencia {
  id: string;
  nombre: string;
  puntos: { t: number; v: number; sospechosa?: boolean }[];
}

export interface LineaUmbral {
  valor: number;
  etiqueta: string;
  severidad: 'advertencia' | 'serio' | 'critico';
}

const M = { arriba: 14, derecha: 92, abajo: 26, izquierda: 52 };

/**
 * Gráfico de tendencia (SVG propio, sin librerías):
 *  - líneas de 2 px, colores categóricos validados en orden fijo (--serie-1..3)
 *  - umbrales como líneas finas discontinuas con su etiqueta (no bandas de color: lo normal no se pinta)
 *  - huecos de datos se dibujan como huecos (no se interpola lo que no se midió)
 *  - lecturas sospechosas (RN-09) marcadas con un anillo
 *  - cruz y tooltip al pasar el cursor; flechas ← → con el teclado
 *  - leyenda con ≥ 2 series y etiqueta directa al final de cada línea
 */
@Component({
  selector: 'aq-tendencia',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[style.height.px]': 'alto()' },
  template: `
    @if (series().length > 1) {
      <ul class="leyenda" aria-hidden="true">
        @for (s of series(); track s.id; let i = $index) {
          <li><span class="muestra" [style.background]="color(i)"></span>{{ s.nombre }}</li>
        }
      </ul>
    }
    <svg [attr.width]="ancho()" [attr.height]="alto()" role="img" [attr.aria-label]="resumen()" tabindex="0"
         (keydown)="teclado($event)" (mouseleave)="cursor.set(null)">
      <!-- rejilla y eje Y -->
      @for (t of ticksY(); track t.v) {
        <line class="grid" [attr.x1]="m.izquierda" [attr.x2]="ancho() - m.derecha" [attr.y1]="t.y" [attr.y2]="t.y" />
        <text class="eje" [attr.x]="m.izquierda - 6" [attr.y]="t.y + 4" text-anchor="end">{{ t.texto }}</text>
      }
      @for (t of ticksX(); track t.x) {
        <text class="eje" [attr.x]="t.x" [attr.y]="alto() - 6" text-anchor="middle">{{ t.texto }}</text>
      }
      <!-- umbrales -->
      @for (u of umbralesVisibles(); track u.etiqueta) {
        <line class="umbral" [class]="'umbral u-' + u.severidad" [attr.x1]="m.izquierda" [attr.x2]="ancho() - m.derecha" [attr.y1]="u.y" [attr.y2]="u.y" />
        <text class="etq-umbral" [attr.x]="ancho() - m.derecha + 6" [attr.y]="u.y + 4">{{ u.etiqueta }}</text>
      }
      <!-- series -->
      @for (s of trazos(); track s.id; let i = $index) {
        <path class="linea" [attr.d]="s.d" [attr.stroke]="color(i)" />
        @for (p of s.sospechosas; track p.x) {
          <circle class="sospechosa" [attr.cx]="p.x" [attr.cy]="p.y" r="4" [attr.stroke]="color(i)" />
        }
        @if (s.fin) {
          <text class="etq-serie" [attr.x]="s.fin.x + 6" [attr.y]="s.fin.y + 4">{{ s.fin.texto }}</text>
        }
      }
      <!-- capa de interacción -->
      @if (cursor(); as c) {
        <line class="cruz" [attr.x1]="c.x" [attr.x2]="c.x" [attr.y1]="m.arriba" [attr.y2]="alto() - m.abajo" />
        @for (p of c.puntos; track p.id; let i = $index) {
          <circle [attr.cx]="c.x" [attr.cy]="p.y" r="4.5" [attr.fill]="color(i)" class="punto" />
        }
      }
      <rect class="captura" [attr.x]="m.izquierda" [attr.y]="m.arriba" [attr.width]="anchoUtil()" [attr.height]="altoUtil()"
            (mousemove)="mover($event)" />
    </svg>
    @if (cursor(); as c) {
      <div class="tooltip" [style.left.px]="c.x > ancho() / 2 ? c.x - 190 : c.x + 12" [style.top.px]="m.arriba + 4" role="status">
        <div class="t-hora">{{ c.fecha }}</div>
        @for (p of c.puntos; track p.id; let i = $index) {
          <div class="t-fila"><span class="muestra" [style.background]="color(i)"></span>{{ p.nombre }}
            <b class="num">{{ p.texto }} {{ unidad() }}</b></div>
        }
      </div>
    }
    @if (!hayDatos()) { <p class="vacio">Sin lecturas en el periodo seleccionado.</p> }
  `,
  styles: `
    :host { display:block; position:relative; width:100%; }
    svg { display:block; overflow:visible; }
    svg:focus-visible { outline:2px solid var(--accion); }
    .grid { stroke: var(--grid); stroke-width:1; }
    .eje { fill: var(--tinta-3); font: 500 11px var(--fuente-datos); font-variant-numeric: tabular-nums; }
    .umbral { stroke-width:1; stroke-dasharray: 5 4; }
    .u-advertencia { stroke: var(--advertencia); } .u-serio { stroke: var(--serio); } .u-critico { stroke: var(--critico); }
    .etq-umbral { fill: var(--tinta-2); font: 500 11px var(--fuente-datos); }
    .linea { fill:none; stroke-width:2; stroke-linejoin:round; stroke-linecap:round; }
    .sospechosa { fill: var(--panel); stroke-width:1.5; }
    .etq-serie { fill: var(--tinta); font: 600 11px var(--fuente-datos); }
    .cruz { stroke: var(--tinta-2); stroke-width:1; }
    .punto { stroke: var(--panel); stroke-width:2; }
    .captura { fill: transparent; cursor: crosshair; }
    .leyenda { list-style:none; display:flex; gap:14px; margin:0 0 4px; padding:0; font-size:var(--t-xs); color:var(--tinta-2); }
    .muestra { display:inline-block; width:10px; height:3px; border-radius:2px; margin-right:5px; vertical-align:middle; }
    .tooltip { position:absolute; width:178px; background:var(--panel-alto); border:1px solid var(--linea); border-radius:var(--radio);
      padding:6px 8px; font-size:var(--t-xs); pointer-events:none; z-index:2; }
    .t-hora { color: var(--tinta-3); margin-bottom:2px; }
    .t-fila { display:flex; align-items:center; gap:2px; } .t-fila b { margin-left:auto; }
    .vacio { position:absolute; inset:40% 0 auto; text-align:center; color:var(--tinta-3); font-size:var(--t-sm); }
  `,
})
export class TendenciaComponent {
  readonly series = input.required<SerieTendencia[]>();
  readonly umbrales = input<LineaUmbral[]>([]);
  readonly unidad = input('');
  readonly decimales = input(2);
  readonly alto = input(240);

  protected readonly m = M;
  protected readonly ancho = signal(600);
  protected readonly cursor = signal<{ x: number; fecha: string; puntos: { id: string; nombre: string; y: number; texto: string }[] } | null>(null);

  constructor() {
    const host = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
    const ro = new ResizeObserver(([e]) => this.ancho.set(Math.max(280, Math.floor(e!.contentRect.width))));
    ro.observe(host);
    inject(DestroyRef).onDestroy(() => ro.disconnect());
  }

  protected color(i: number): string {
    return `var(--serie-${(i % 3) + 1})`;
  }

  protected readonly anchoUtil = computed(() => this.ancho() - M.izquierda - M.derecha);
  protected readonly altoUtil = computed(() => this.alto() - M.arriba - M.abajo);
  protected readonly hayDatos = computed(() => this.series().some((s) => s.puntos.length > 0));

  private readonly dominio = computed(() => {
    const pts = this.series().flatMap((s) => s.puntos);
    if (!pts.length) return { t0: Date.now() - 3.6e6, t1: Date.now(), v0: 0, v1: 1 };
    let v0 = Math.min(...pts.map((p) => p.v));
    let v1 = Math.max(...pts.map((p) => p.v));
    // incluir umbrales cercanos para que el operador vea cuánto margen queda
    for (const u of this.umbrales()) if (u.valor > v0 - (v1 - v0) * 1.5 && u.valor < v1 + (v1 - v0) * 1.5 + 1) { v0 = Math.min(v0, u.valor); v1 = Math.max(v1, u.valor); }
    const pad = (v1 - v0 || Math.abs(v1) * 0.05 || 1) * 0.08;
    return { t0: Math.min(...pts.map((p) => p.t)), t1: Math.max(...pts.map((p) => p.t)), v0: v0 - pad, v1: v1 + pad };
  });

  private x = (t: number) => {
    const d = this.dominio();
    return M.izquierda + ((t - d.t0) / (d.t1 - d.t0 || 1)) * this.anchoUtil();
  };
  private y = (v: number) => {
    const d = this.dominio();
    return M.arriba + (1 - (v - d.v0) / (d.v1 - d.v0 || 1)) * this.altoUtil();
  };

  protected readonly ticksY = computed(() => {
    const d = this.dominio();
    const paso = pasoBonito((d.v1 - d.v0) / 4);
    const out: { v: number; y: number; texto: string }[] = [];
    for (let v = Math.ceil(d.v0 / paso) * paso; v <= d.v1; v += paso) out.push({ v, y: this.y(v), texto: num(v, paso < 1 ? 1 : 0) });
    return out;
  });

  protected readonly ticksX = computed(() => {
    const d = this.dominio();
    const n = Math.max(2, Math.floor(this.anchoUtil() / 120));
    const largo = d.t1 - d.t0 > 36 * 3.6e6;
    return Array.from({ length: n + 1 }, (_, i) => {
      const t = d.t0 + ((d.t1 - d.t0) * i) / n;
      return { x: this.x(t), texto: largo ? fechaHora(new Date(t)) : hora(new Date(t)).slice(0, 5) };
    });
  });

  protected readonly umbralesVisibles = computed(() => {
    const d = this.dominio();
    return this.umbrales().filter((u) => u.valor >= d.v0 && u.valor <= d.v1).map((u) => ({ ...u, y: this.y(u.valor) }));
  });

  protected readonly trazos = computed(() =>
    this.series().map((s) => {
      const pts = [...s.puntos].sort((a, b) => a.t - b.t);
      const intervalos = pts.slice(1).map((p, i) => p.t - pts[i]!.t).sort((a, b) => a - b);
      const mediana = intervalos[Math.floor(intervalos.length / 2)] ?? Infinity;
      let d = '';
      pts.forEach((p, i) => {
        const corte = i === 0 || p.t - pts[i - 1]!.t > mediana * 3;
        d += `${corte ? 'M' : 'L'}${this.x(p.t).toFixed(1)},${this.y(p.v).toFixed(1)}`;
      });
      const ult = pts.at(-1);
      return {
        id: s.id,
        d,
        sospechosas: pts.filter((p) => p.sospechosa).map((p) => ({ x: this.x(p.t), y: this.y(p.v) })),
        fin: ult ? { x: this.x(ult.t), y: this.y(ult.v), texto: `${num(ult.v, this.decimales())}${this.series().length > 1 ? ' · ' + s.nombre : ''}` } : null,
      };
    }),
  );

  protected readonly resumen = computed(() =>
    this.series()
      .map((s) => {
        const u = s.puntos.at(-1);
        return `${s.nombre}: último valor ${u ? num(u.v, this.decimales()) : 'sin datos'} ${this.unidad()}`;
      })
      .join('. '),
  );

  protected mover(ev: MouseEvent) {
    const rect = (ev.currentTarget as SVGRectElement).ownerSVGElement!.getBoundingClientRect();
    this.ubicar(ev.clientX - rect.left);
  }

  protected teclado(ev: KeyboardEvent) {
    if (ev.key !== 'ArrowLeft' && ev.key !== 'ArrowRight') return;
    ev.preventDefault();
    const actual = this.cursor()?.x ?? this.ancho() - M.derecha;
    this.ubicar(actual + (ev.key === 'ArrowLeft' ? -10 : 10));
  }

  private ubicar(px: number) {
    const d = this.dominio();
    const t = d.t0 + ((px - M.izquierda) / this.anchoUtil()) * (d.t1 - d.t0);
    const puntos = this.series().flatMap((s) => {
      if (!s.puntos.length) return [];
      const p = s.puntos.reduce((a, b) => (Math.abs(b.t - t) < Math.abs(a.t - t) ? b : a));
      return [{ id: s.id, nombre: s.nombre, y: this.y(p.v), texto: num(p.v, this.decimales()), t: p.t }];
    });
    if (!puntos.length) return;
    this.cursor.set({ x: this.x(puntos[0]!.t), fecha: fechaHora(new Date(puntos[0]!.t)), puntos });
  }
}

function pasoBonito(bruto: number): number {
  const pot = 10 ** Math.floor(Math.log10(bruto || 1));
  const f = bruto / pot;
  return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * pot;
}
