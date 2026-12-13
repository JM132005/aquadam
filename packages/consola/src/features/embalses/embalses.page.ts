import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { map } from 'rxjs';
import { ESTADOS_SENSOR, type EstadoSensor, type SensorDto } from '@aquadam/contracts';
import { HidrologiaPort } from '../../core/ports';
import { SesionStore } from '../../core/sesion.store';
import { AvisosService } from '../../core/avisos.service';
import { ConsolaStore } from '../../application/consola.store';
import { PanelComponent } from '../../shared/ui/panel.component';
import { EstadoComponent } from '../../shared/ui/estado.component';
import { KpiComponent } from '../../shared/ui/kpi.component';
import { DialogoComponent } from '../../shared/ui/dialogo.component';
import { TendenciaComponent, type LineaUmbral, type SerieTendencia } from '../../shared/ui/tendencia.component';
import { CeldaDirective, TablaComponent, type Columna } from '../../shared/ui/tabla.component';
import { EtiquetaPipe, NumPipe, fechaHora, num } from '../../shared/formato';

const RANGOS = [
  { clave: '6h', texto: '6 horas', ms: 6 * 3.6e6, agregacion: '5M' as const },
  { clave: '24h', texto: '24 horas', ms: 24 * 3.6e6, agregacion: '5M' as const },
  { clave: '48h', texto: '48 horas', ms: 48 * 3.6e6, agregacion: '1H' as const },
];

/** Detalle de un embalse: series por sensor con rango ajustable, umbrales, y gestión de sensores (RF-11, RN-07). */
@Component({
  selector: 'aq-embalses',
  standalone: true,
  imports: [PanelComponent, EstadoComponent, KpiComponent, DialogoComponent, TendenciaComponent, TablaComponent, CeldaDirective, EtiquetaPipe, NumPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="titulo">
      <h1>Embalses y sensores</h1>
      <div class="pestanas" role="tablist">
        @for (e of consola.embalses(); track e.embalse.id) {
          <button type="button" role="tab" [attr.aria-selected]="e.embalse.id === sel()?.embalse?.id" (click)="ir(e.embalse.id)">{{ e.embalse.nombre }}</button>
        }
      </div>
    </div>

    @if (sel(); as e) {
      <section class="kpis">
        <aq-kpi etiqueta="Nivel actual" [valor]="fmt(e.nivelActualM, 2)" unidad="m" [contexto]="'Semáforo: ' + (e.semaforo | etiqueta)" />
        <aq-kpi etiqueta="Tendencia" [valor]="e.tendenciaMh === null ? '—' : (e.tendenciaMh > 0 ? '+' : '') + fmt(e.tendenciaMh, 2)" unidad="m/h" contexto="Última hora" />
        <aq-kpi etiqueta="Cota de coronación" [valor]="fmt(e.embalse.cotaCoronacionM, 1)" unidad="m" [contexto]="'Margen ' + fmt(e.nivelActualM === null ? null : e.embalse.cotaCoronacionM - e.nivelActualM, 2) + ' m'" />
        <aq-kpi etiqueta="Capacidad" [valor]="fmt(e.embalse.capacidadHm3, 0)" unidad="hm³" [contexto]="e.embalse.rio" />
        <aq-kpi etiqueta="Lluvia prevista 24 h" [valor]="fmt(e.precipitacion24hMm, 1)" unidad="mm" contexto="Servicio externo de pronóstico" />
      </section>

      <aq-panel titulo="Series de lecturas" [subtitulo]="'Sensor ' + (sensorSel()?.codigo ?? '') + ' · ' + rangoSel().texto" req="RF-11 RN-07 RN-09">
        <div acciones class="controles">
          <label class="visualmente-oculto" for="sel-sensor">Sensor</label>
          <select id="sel-sensor" class="sel" [value]="sensorSel()?.id" (change)="sensorId.set($any($event.target).value)">
            @for (s of sensoresSel(); track s.id) { <option [value]="s.id">{{ s.codigo }} · {{ s.tipo | etiqueta }}</option> }
          </select>
          <div class="seg" role="group" aria-label="Rango de tiempo">
            @for (r of rangos; track r.clave) {
              <button type="button" [attr.aria-pressed]="r.clave === rango()" (click)="rango.set(r.clave)">{{ r.texto }}</button>
            }
          </div>
        </div>
        <aq-tendencia [series]="serie()" [umbrales]="sensorSel()?.tipo === 'NIVEL' ? umbrales() : []" [unidad]="sensorSel()?.unidad ?? ''" [alto]="300" />
      </aq-panel>

      <div class="dos">
        <aq-panel titulo="Sensores del embalse" req="RN-07 RNF-05" [sinRelleno]="false">
          <aq-tabla [filas]="sensoresSel()" [columnas]="colSensores" [buscable]="false" nombreArchivo="sensores">
            <ng-template aqCelda="estado" let-s><aq-estado [valor]="s.estado" /></ng-template>
            <ng-template aqCelda="acciones" let-s>
              @if (sesion.tiene('SENSORES_GESTIONAR')) { <button class="btn btn-texto" type="button" (click)="editar(s)">Cambiar estado</button> }
            </ng-template>
          </aq-tabla>
        </aq-panel>
        <aq-panel titulo="Umbrales vigentes" req="RN-07">
          <table class="datos">
            <thead><tr><th>Nivel</th><th class="num">Desde</th><th class="num">Hasta</th></tr></thead>
            <tbody>@for (u of e.umbrales; track u.nivel) {
              <tr><td><aq-estado [valor]="u.nivel" /></td><td class="num">{{ u.valorMinM | num: 2 }} m</td><td class="num">{{ u.valorMaxM | num: 2 }} m</td></tr>
            }</tbody>
          </table>
          <p class="ayuda">Los sensores en falla o mantenimiento no cuentan para el semáforo. Sin lecturas válidas, el semáforo pasa a vigilancia.</p>
        </aq-panel>
      </div>
    }

    <aq-dialogo [titulo]="'Estado del sensor ' + (editando()?.codigo ?? '')" [abierto]="!!editando()" (cerrado)="editando.set(null)">
      <div class="campo"><label for="nuevo-estado">Nuevo estado</label>
        <select id="nuevo-estado" [value]="nuevoEstado()" (change)="nuevoEstado.set($any($event.target).value)">
          @for (x of estadosSensor; track x) { <option [value]="x">{{ x | etiqueta }}</option> }
        </select></div>
      <div class="campo"><label for="motivo-s">Motivo</label>
        <textarea id="motivo-s" [value]="motivo()" (input)="motivo.set($any($event.target).value)"></textarea>
        <span class="ayuda">Queda registrado en la auditoría.</span></div>
      <ng-container ngProjectAs="[pie]">
        <button class="btn" type="button" (click)="editando.set(null)">Volver</button>
        <button class="btn btn-primario" type="button" [disabled]="motivo().trim().length < 5" (click)="guardarEstado()">Guardar estado</button>
      </ng-container>
    </aq-dialogo>
  `,
  styles: `
    .titulo { display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:12px; margin-bottom:12px; }
    .pestanas, .seg { display:flex; gap:6px; }
    .pestanas button, .seg button { all:unset; cursor:pointer; padding:6px 10px; border:1px solid var(--linea); border-radius:var(--radio); background:var(--panel); font-size:var(--t-sm); }
    .pestanas button[aria-selected='true'], .seg button[aria-pressed='true'] { border-color:var(--accion); box-shadow: inset 0 -3px 0 var(--accion); }
    .pestanas button:focus-visible, .seg button:focus-visible { outline:2px solid var(--accion); }
    .kpis { display:grid; grid-template-columns:repeat(auto-fit, minmax(170px, 1fr)); gap:10px; margin-bottom:12px; }
    .controles { display:flex; gap:8px; align-items:center; }
    /* Teléfono (ADR-09 paso 5): diseño para menos de 600 px */
    @media (max-width: 600px) { .controles { flex-wrap:wrap; } }
    .sel { font:inherit; padding:6px 8px; border:1px solid var(--linea); border-radius:var(--radio); background:var(--panel-alto); color:var(--tinta); }
    .dos { display:grid; grid-template-columns: 2fr 1fr; gap:12px; margin-top:12px; }
    @media (max-width: 1000px) { .dos { grid-template-columns: 1fr; } }
    .ayuda { color:var(--tinta-3); font-size:var(--t-sm); margin-top:10px; }
  `,
})
export class EmbalsesPage {
  protected readonly consola = inject(ConsolaStore);
  protected readonly sesion = inject(SesionStore);
  private readonly hidrologia = inject(HidrologiaPort);
  private readonly avisos = inject(AvisosService);
  private readonly router = inject(Router);
  protected readonly fmt = num;
  protected readonly rangos = RANGOS;
  protected readonly estadosSensor = ESTADOS_SENSOR;

  private readonly idRuta = toSignal(inject(ActivatedRoute).paramMap.pipe(map((p) => p.get('id'))));
  protected readonly sel = computed(() => {
    const l = this.consola.embalses();
    return l.find((e) => e.embalse.id === this.idRuta()) ?? l.at(0) ?? null;
  });
  protected readonly sensoresSel = computed(() => this.consola.sensores().filter((s) => s.embalseId === this.sel()?.embalse.id));
  protected readonly sensorId = signal<string | null>(null);
  protected readonly sensorSel = computed(() => this.sensoresSel().find((s) => s.id === this.sensorId()) ?? this.sensoresSel().at(0) ?? null);
  protected readonly rango = signal('24h');
  protected readonly rangoSel = computed(() => RANGOS.find((r) => r.clave === this.rango())!);
  protected readonly serie = signal<SerieTendencia[]>([]);

  protected readonly editando = signal<SensorDto | null>(null);
  protected readonly nuevoEstado = signal<EstadoSensor>('OK');
  protected readonly motivo = signal('');

  protected readonly colSensores: Columna<SensorDto>[] = [
    { clave: 'codigo', titulo: 'Código' },
    { clave: 'tipo', titulo: 'Tipo' },
    { clave: 'ultimoValor', titulo: 'Último valor', num: true, valor: (s) => (s.ultimoValor === null ? null : `${num(s.ultimoValor, 2)} ${s.unidad}`) },
    { clave: 'ultimoHeartbeat', titulo: 'Última señal', valor: (s) => fechaHora(s.ultimoHeartbeat) },
    { clave: 'estado', titulo: 'Estado' },
    { clave: 'acciones', titulo: '', ordenable: false, valor: () => '' },
  ];

  protected readonly umbrales = computed<LineaUmbral[]>(() =>
    (this.sel()?.umbrales ?? []).filter((u) => u.nivel !== 'VERDE').map((u) => ({
      valor: u.valorMinM,
      etiqueta: `${u.nivel === 'AMARILLO' ? 'Vigilancia' : u.nivel === 'NARANJA' ? 'Alerta' : 'Emergencia'} ${num(u.valorMinM, 1)}`,
      severidad: u.nivel === 'AMARILLO' ? 'advertencia' : u.nivel === 'NARANJA' ? 'serio' : 'critico',
    })),
  );

  constructor() {
    effect(() => {
      const s = this.sensorSel();
      const r = this.rangoSel();
      this.consola.actualizadoEn();
      if (s) untracked(() => void this.cargarSerie(s, r.ms, r.agregacion));
    });
  }

  protected ir(id: string) {
    this.sensorId.set(null);
    void this.router.navigate(['/consola/embalses', id]);
  }

  protected editar(s: SensorDto) {
    this.nuevoEstado.set(s.estado);
    this.motivo.set('');
    this.editando.set(s);
  }

  protected async guardarEstado() {
    const s = this.editando()!;
    try {
      await this.hidrologia.cambiarEstadoSensor(s.id, this.nuevoEstado(), this.motivo());
      this.avisos.exito(`Sensor ${s.codigo} actualizado.`);
      this.editando.set(null);
      await this.consola.refrescar();
    } catch (e) {
      this.avisos.error(e);
    }
  }

  private async cargarSerie(s: SensorDto, ms: number, agregacion: 'RAW' | '5M' | '1H') {
    const hasta = new Date();
    try {
      const r = await this.hidrologia.serie({ sensorId: s.id, desde: new Date(hasta.getTime() - ms), hasta, agregacion });
      this.serie.set([{ id: s.id, nombre: s.codigo, puntos: r.puntos.map((p) => ({ t: new Date(p.ts).getTime(), v: p.valor, sospechosa: p.calidad === 'SOSPECHOSA' })) }]);
    } catch {
      /* se conserva la serie anterior */
    }
  }
}
