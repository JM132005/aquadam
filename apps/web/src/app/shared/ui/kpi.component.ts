import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** Indicador numérico compacto: etiqueta, valor grande, unidad y una línea de contexto. */
@Component({
  selector: 'aq-kpi',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.data-alarma]': 'alarma()' },
  template: `
    <div class="etq">{{ etiqueta() }}</div>
    <div class="valor"><span class="dato">{{ valor() }}</span>@if (unidad()) {<span class="u">{{ unidad() }}</span>}</div>
    @if (contexto()) { <div class="ctx">{{ contexto() }}</div> }
  `,
  styles: `
    :host { display:block; padding:10px 12px; border:1px solid var(--linea-suave); border-radius:var(--radio); background:var(--panel-alto); min-width:0; }
    :host([data-alarma='advertencia']) { box-shadow: inset 4px 0 0 var(--advertencia); }
    :host([data-alarma='serio']) { box-shadow: inset 4px 0 0 var(--serio); }
    :host([data-alarma='critico']) { box-shadow: inset 4px 0 0 var(--critico); }
    .etq { font-size:var(--t-xs); color:var(--tinta-2); }
    .valor { display:flex; align-items:baseline; gap:4px; margin-top:2px; }
    .dato { font-size:var(--t-xl); line-height:1.1; }
    .u { color:var(--tinta-2); font-size:var(--t-sm); }
    .ctx { font-size:var(--t-xs); color:var(--tinta-3); margin-top:2px; }
  `,
})
export class KpiComponent {
  readonly etiqueta = input.required<string>();
  readonly valor = input.required<string>();
  readonly unidad = input('');
  readonly contexto = input('');
  readonly alarma = input<'advertencia' | 'serio' | 'critico' | null>(null);
}

/** Barras horizontales de una sola serie (sin leyenda: el título del panel nombra la serie). */
@Component({
  selector: 'aq-barras',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ul role="list">
      @for (b of normalizadas(); track b.etiqueta) {
        <li [title]="b.etiqueta + ': ' + b.valor">
          <span class="etq">{{ b.etiqueta }}</span>
          <span class="pista"><span class="barra" [style.width.%]="b.pct" [class]="'barra ' + (b.severidad ?? '')"></span></span>
          <span class="val dato">{{ b.valor }}</span>
        </li>
      }
    </ul>
  `,
  styles: `
    ul { list-style:none; margin:0; padding:0; display:grid; gap:6px; }
    li { display:grid; grid-template-columns: minmax(110px, 38%) 1fr 48px; align-items:center; gap:8px; font-size:var(--t-sm); }
    .etq { color:var(--tinta-2); overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
    .pista { height:12px; }
    .barra { display:block; height:12px; background: var(--serie-1); border-radius:0 4px 4px 0; min-width:2px; }
    .barra.critico { background: var(--critico); } .barra.advertencia { background: var(--advertencia); }
    .val { text-align:right; }
  `,
})
export class BarrasComponent {
  readonly items = input.required<{ etiqueta: string; valor: number; severidad?: 'critico' | 'advertencia' }[]>();
  protected readonly normalizadas = computed(() => {
    const max = Math.max(1, ...this.items().map((i) => i.valor));
    return this.items().map((i) => ({ ...i, pct: (i.valor / max) * 100 }));
  });
}
