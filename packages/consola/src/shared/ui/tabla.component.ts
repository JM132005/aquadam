import {
  ChangeDetectionStrategy,
  Component,
  Directive,
  TemplateRef,
  computed,
  contentChildren,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { IconoComponent } from './icono.component';

export interface Columna<T> {
  clave: string;
  titulo: string;
  num?: boolean;
  /** Valor usado para ordenar, filtrar y exportar. Por defecto fila[clave]. */
  valor?: (fila: T) => string | number | null;
  ordenable?: boolean;
}

/** Plantilla personalizada de celda: <ng-template aqCelda="estado" let-fila>…</ng-template> */
@Directive({ selector: 'ng-template[aqCelda]', standalone: true })
export class CeldaDirective {
  readonly aqCelda = input.required<string>();
  readonly plantilla = inject(TemplateRef<{ $implicit: unknown }>);

  /** La fila llega como `any` en la plantilla para poder leer sus campos con plantillas estrictas. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  static ngTemplateContextGuard(_d: CeldaDirective, ctx: unknown): ctx is { $implicit: any } {
    return true;
  }
}

/**
 * Tabla de datos de la consola: búsqueda, orden por columna, paginación y exportación CSV (RF-11, RF-12).
 * El CSV exporta exactamente lo que el usuario está viendo (filtro + orden), con BOM para Excel.
 */
@Component({
  selector: 'aq-tabla',
  standalone: true,
  imports: [NgTemplateOutlet, IconoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="barra">
      @if (buscable()) {
        <label class="buscar">
          <aq-icono nombre="buscar" [tam]="16" />
          <span class="visualmente-oculto">Buscar en la tabla</span>
          <input type="search" [placeholder]="'Buscar en ' + filas().length + ' registros'" [value]="texto()" (input)="texto.set($any($event.target).value); pagina.set(1)" />
        </label>
      }
      <span class="cuenta num">{{ filtradas().length }} de {{ filas().length }}</span>
      @if (exportable()) {
        <button class="btn btn-texto" type="button" (click)="exportar()"><aq-icono nombre="descargar" [tam]="16" />Exportar CSV</button>
      }
    </div>
    <div class="desplazable">
      <table class="datos">
        <thead>
          <tr>
            @for (c of columnas(); track c.clave) {
              <th [class.num]="c.num" [attr.aria-sort]="orden()?.clave === c.clave ? (orden()!.asc ? 'ascending' : 'descending') : null">
                @if (c.ordenable !== false) {
                  <button type="button" class="orden" (click)="ordenar(c.clave)">{{ c.titulo }}
                    <span aria-hidden="true">{{ orden()?.clave === c.clave ? (orden()!.asc ? '↑' : '↓') : '' }}</span></button>
                } @else { {{ c.titulo }} }
              </th>
            }
          </tr>
        </thead>
        <tbody>
          @for (f of visibles(); track idDe()(f)) {
            <tr [class.seleccionada]="seleccionada() === idDe()(f)" [class.clicable]="clicable()" (click)="filaClic.emit(f)"
                [attr.tabindex]="clicable() ? 0 : null" (keydown.enter)="filaClic.emit(f)">
              @for (c of columnas(); track c.clave) {
                <td [class.num]="c.num">
                  @if (plantilla(c.clave); as t) {
                    <ng-container *ngTemplateOutlet="t; context: { $implicit: f }" />
                  } @else { {{ texto_(f, c) }} }
                </td>
              }
            </tr>
          } @empty {
            <tr><td class="vacio" [attr.colspan]="columnas().length">{{ texto() ? 'Ningún registro coincide con la búsqueda.' : vacio() }}</td></tr>
          }
        </tbody>
      </table>
    </div>
    @if (paginas() > 1) {
      <nav class="paginacion" aria-label="Paginación">
        <button class="btn btn-texto" type="button" [disabled]="pagina() === 1" (click)="pagina.set(pagina() - 1)">Anterior</button>
        <span class="num">Página {{ pagina() }} de {{ paginas() }}</span>
        <button class="btn btn-texto" type="button" [disabled]="pagina() === paginas()" (click)="pagina.set(pagina() + 1)">Siguiente</button>
      </nav>
    }
  `,
  styles: `
    :host { display:block; }
    .barra { display:flex; align-items:center; gap:var(--esp-3); padding:8px 0; }
    .buscar { display:flex; align-items:center; gap:6px; border:1px solid var(--linea); border-radius:var(--radio); background:var(--panel-alto); padding:0 8px; color:var(--tinta-3); flex:1; max-width:340px; }
    .buscar input { border:0; background:transparent; font:inherit; color:var(--tinta); padding:7px 0; width:100%; outline:none; }
    .cuenta { color:var(--tinta-3); font-size:var(--t-xs); margin-left:auto; }
    .desplazable { overflow-x:auto; -webkit-overflow-scrolling:touch; }
    @media (max-width: 600px) { .barra { flex-wrap:wrap; } .buscar { flex:1 1 100%; } }
    .orden { all:unset; cursor:pointer; font-weight:600; }
    .orden:focus-visible { outline:2px solid var(--accion); }
    tr.clicable { cursor:pointer; }
    .vacio { text-align:center; color:var(--tinta-3); padding:24px 8px; }
    .paginacion { display:flex; align-items:center; justify-content:flex-end; gap:var(--esp-2); padding-top:8px; font-size:var(--t-sm); color:var(--tinta-2); }
  `,
})
export class TablaComponent<T extends object> {
  readonly filas = input.required<T[]>();
  readonly columnas = input.required<Columna<T>[]>();
  readonly idDe = input<(f: T) => string>((f) => String((f as Record<string, unknown>)['id']));
  readonly tamano = input(15);
  readonly buscable = input(true);
  readonly exportable = input(true);
  readonly clicable = input(false);
  readonly seleccionada = input<string | null>(null);
  readonly vacio = input('No hay registros.');
  readonly nombreArchivo = input('aquadam');
  readonly filaClic = output<T>();

  private readonly celdas = contentChildren(CeldaDirective);
  protected readonly texto = signal('');
  protected readonly pagina = signal(1);
  protected readonly orden = signal<{ clave: string; asc: boolean } | null>(null);

  protected plantilla(clave: string) {
    return this.celdas().find((c) => c.aqCelda() === clave)?.plantilla ?? null;
  }

  protected valor(f: T, c: Columna<T>): string | number | null {
    if (c.valor) return c.valor(f);
    const v = (f as Record<string, unknown>)[c.clave];
    return typeof v === 'number' || typeof v === 'string' ? v : v == null ? null : String(v);
  }

  protected texto_(f: T, c: Columna<T>): string {
    const v = this.valor(f, c);
    return v === null || v === '' ? '—' : String(v);
  }

  protected readonly filtradas = computed(() => {
    const q = this.texto().trim().toLowerCase();
    let r = this.filas();
    if (q) r = r.filter((f) => this.columnas().some((c) => String(this.valor(f, c) ?? '').toLowerCase().includes(q)));
    const o = this.orden();
    if (o) {
      const col = this.columnas().find((c) => c.clave === o.clave)!;
      r = [...r].sort((a, b) => {
        const va = this.valor(a, col);
        const vb = this.valor(b, col);
        const cmp = typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va ?? '').localeCompare(String(vb ?? ''), 'es');
        return o.asc ? cmp : -cmp;
      });
    }
    return r;
  });

  protected readonly paginas = computed(() => Math.max(1, Math.ceil(this.filtradas().length / this.tamano())));
  protected readonly visibles = computed(() => {
    const p = Math.min(this.pagina(), this.paginas());
    return this.filtradas().slice((p - 1) * this.tamano(), p * this.tamano());
  });

  protected ordenar(clave: string) {
    const o = this.orden();
    this.orden.set(o?.clave === clave ? (o.asc ? { clave, asc: false } : null) : { clave, asc: true });
  }

  protected exportar() {
    const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lineas = [
      this.columnas().map((c) => esc(c.titulo)).join(';'),
      ...this.filtradas().map((f) => this.columnas().map((c) => esc(this.valor(f, c))).join(';')),
    ];
    const blob = new Blob(['﻿' + lineas.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${this.nombreArchivo()}-${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '')}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }
}
