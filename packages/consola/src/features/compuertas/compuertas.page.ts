import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import type { CompuertaDto, ManiobraDto } from '@aquadam/contracts';
import { ConsolaStore } from '../../application/consola.store';
import { SesionStore } from '../../core/sesion.store';
import { PanelComponent } from '../../shared/ui/panel.component';
import { EstadoComponent } from '../../shared/ui/estado.component';
import { EtiquetaPipe, NumPipe } from '../../shared/formato';
import { AsistenteManiobraComponent } from './asistente-maniobra.component';

/**
 * Operación de compuertas (RF-06). Izquierda: todas las compuertas agrupadas por embalse.
 * Derecha: la compuerta seleccionada con su maniobra activa o el asistente para una nueva.
 */
@Component({
  selector: 'aq-compuertas',
  standalone: true,
  imports: [PanelComponent, EstadoComponent, EtiquetaPipe, NumPipe, AsistenteManiobraComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Compuertas</h1>
    <div class="dos">
      <aq-panel titulo="Compuertas de alivio y fondo" subtitulo="Seleccione una para operarla" req="RF-06 RF-11" [sinRelleno]="true">
        @for (g of grupos(); track g.embalse) {
          <h3 class="grupo">{{ g.embalse }}</h3>
          <ul class="lista" role="listbox" [attr.aria-label]="'Compuertas de ' + g.embalse">
            @for (c of g.compuertas; track c.id) {
              <li role="option" [attr.aria-selected]="c.id === sel()?.id" tabindex="0" (click)="elegir(c.id)" (keydown.enter)="elegir(c.id)" [attr.data-compuerta]="c.codigo">
                <div class="vis" aria-hidden="true"><span [style.height.%]="c.aperturaPct"></span></div>
                <div class="txt"><b class="dato">{{ c.codigo }}</b><small>{{ c.tipo }}</small></div>
                <span class="pct dato">{{ c.aperturaPct }} %</span>
                <aq-estado [valor]="c.maniobraActivaId ? 'EN_EJECUCION' : c.estado" [etiqueta]="c.maniobraActivaId ? 'Maniobra activa' : null" />
              </li>
            }
          </ul>
        }
      </aq-panel>

      @if (sel(); as c) {
        <aq-panel [titulo]="'Compuerta ' + c.codigo" [subtitulo]="c.tipo + ' · ' + c.embalseNombre + ' · ' + (c.anchoM | num: 1) + ' × ' + (c.alturaMaxM | num: 1) + ' m'" req="RF-06 RN-02 RN-06">
          @if (sesion.tiene('MANIOBRA_SOLICITAR')) {
            <aq-asistente-maniobra [compuerta]="c" [maniobraId]="c.maniobraActivaId" (cambio)="alCambiar($event)" />
          } @else {
            <p class="ayuda">Su rol ({{ sesion.usuario()?.rol | etiqueta }}) puede consultar las compuertas pero no operarlas.</p>
          }
        </aq-panel>
      } @else {
        <aq-panel titulo="Sin selección"><p class="ayuda">Elija una compuerta de la lista.</p></aq-panel>
      }
    </div>
  `,
  styles: `
    h1 { margin-bottom:12px; }
    .dos { display:grid; grid-template-columns: minmax(300px, 380px) 1fr; gap:12px; align-items:start; }
    @media (max-width: 960px) { .dos { grid-template-columns: 1fr; } }
    .grupo { padding:10px 14px 4px; color:var(--tinta-2); font-size:var(--t-sm); }
    .lista { list-style:none; margin:0; padding:0 6px 8px; }
    .lista li { display:grid; grid-template-columns: 14px 1fr auto auto; gap:10px; align-items:center; padding:8px; border-radius:var(--radio); cursor:pointer; }
    .lista li:hover { background:var(--panel-alto); }
    .lista li[aria-selected='true'] { background:var(--accion-suave); box-shadow: inset 3px 0 0 var(--accion); }
    .lista li:focus-visible { outline:2px solid var(--accion); }
    .vis { width:14px; height:32px; border:1px solid var(--tinta-3); border-radius:2px; display:flex; align-items:flex-end; background:var(--panel-alto); }
    .vis span { display:block; width:100%; background:var(--agua); }
    .txt small { display:block; color:var(--tinta-3); font-size:var(--t-xs); }
    .pct { font-size:var(--t-md); }
    .ayuda { color:var(--tinta-3); }
    /* Teléfono (ADR-09 paso 5): diseño para menos de 600 px */
    @media (max-width: 600px) { .lista li { grid-template-columns: 14px minmax(0, 1fr) auto auto; gap:8px; } }
  `,
})
export class CompuertasPage {
  private readonly consola = inject(ConsolaStore);
  protected readonly sesion = inject(SesionStore);
  private readonly router = inject(Router);
  private readonly seleccion = signal<string | null>(inject(ActivatedRoute).snapshot.queryParamMap.get('id'));

  protected readonly grupos = computed(() => {
    const porEmbalse = new Map<string, CompuertaDto[]>();
    for (const c of this.consola.compuertas()) porEmbalse.set(c.embalseNombre, [...(porEmbalse.get(c.embalseNombre) ?? []), c]);
    return [...porEmbalse.entries()].map(([embalse, compuertas]) => ({ embalse, compuertas }));
  });

  protected readonly sel = computed(() => {
    const cs = this.consola.compuertas();
    return cs.find((c) => c.id === this.seleccion()) ?? cs.at(0) ?? null;
  });

  protected elegir(id: string) {
    this.seleccion.set(id);
    void this.router.navigate([], { queryParams: { id }, replaceUrl: true });
  }

  protected alCambiar(_m: ManiobraDto) {
    void this.consola.refrescar();
  }
}
