import { ChangeDetectionStrategy, Component, computed, effect, inject, signal, untracked } from '@angular/core';
import type { SimulacionDto, ZonaRiesgoDto } from '@aquadam/contracts';
import { AlertasPort, CompuertasPort } from '../../core/ports';
import { comoErrorApp } from '../../core/errores';
import { ConsolaStore } from '../../application/consola.store';
import { PanelComponent } from '../../shared/ui/panel.component';
import { KpiComponent } from '../../shared/ui/kpi.component';
import { EstadoComponent } from '../../shared/ui/estado.component';
import { MapaZonasComponent } from '../../shared/ui/mapa-zonas.component';
import { NumPipe, num } from '../../shared/formato';

interface Escenario {
  id: number;
  compuerta: string;
  aperturaPct: number;
  nivelM: number;
  caudalM3s: number;
  zonas: number;
  primeraLlegadaMin: number | null;
}

/**
 * Simulación exploratoria de caudales (P5). No crea maniobras: sirve para comparar escenarios
 * antes de solicitar una. Usa el mismo modelo hidráulico que la autorización (RN-05).
 */
@Component({
  selector: 'aq-simulacion',
  standalone: true,
  imports: [PanelComponent, KpiComponent, EstadoComponent, MapaZonasComponent, NumPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Simulación de caudales</h1>
    <p class="intro">Modelo hidráulico simplificado para comparar escenarios. Los resultados orientan la decisión; no reemplazan un estudio calibrado.</p>

    <div class="rejilla">
      <aq-panel class="c4" titulo="Parámetros" req="RF-04 RN-05">
        <div class="campo"><label for="s-c">Compuerta</label>
          <select id="s-c" [value]="compuertaId()" (change)="compuertaId.set($any($event.target).value)">
            @for (c of consola.compuertas(); track c.id) { <option [value]="c.id">{{ c.codigo }} · {{ c.embalseNombre }} ({{ c.aperturaPct }} % actual)</option> }
          </select></div>
        <div class="campo"><label for="s-a">Apertura: <b class="dato">{{ apertura() }} %</b></label>
          <input id="s-a" type="range" min="0" max="100" step="5" [value]="apertura()" (input)="apertura.set(+$any($event.target).value)" /></div>
        <div class="campo">
          <label><input type="checkbox" [checked]="nivelManual() !== null" (change)="alternarNivel($any($event.target).checked)" /> Usar un nivel hipotético</label>
          @if (nivelManual() !== null) {
            <input type="number" step="0.1" [value]="nivelManual()" (change)="nivelManual.set(+$any($event.target).value)" aria-label="Nivel hipotético en metros" />
            <span class="ayuda">Útil para preparar el plan ante una crecida prevista.</span>
          }
        </div>
        <button class="btn" type="button" (click)="guardarEscenario()" [disabled]="!resultado()">Guardar escenario para comparar</button>
        @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
      </aq-panel>

      <aq-panel class="c8" titulo="Resultado" [subtitulo]="resultado() ? 'Nivel del embalse usado: ' + fmt(resultado()!.nivelEmbalseM, 2) + ' m' : ''" req="RF-04">
        @if (resultado(); as r) {
          <div class="kpis">
            <aq-kpi etiqueta="Caudal descargado" [valor]="fmt(r.caudalM3s, 0)" unidad="m³/s" [contexto]="'Velocidad ' + fmt(r.velocidadMs, 1) + ' m/s'" />
            <aq-kpi etiqueta="Zonas afectadas" [valor]="'' + r.zonasAfectadas.length" [alarma]="r.zonasAfectadas.length ? 'serio' : null"
              [contexto]="r.zonasAfectadas.length ? 'Primera llegada en ' + r.zonasAfectadas[0].tiempoLlegadaMin + ' min' : 'Sin afectación prevista'" />
            <aq-kpi etiqueta="Respecto a 40 %" [valor]="apertura() > 40 ? 'Requiere evacuación' : 'Dentro del límite'"
              [alarma]="apertura() > 40 ? 'advertencia' : null" contexto="Regla RN-02" />
          </div>
          <svg class="curva" viewBox="0 0 520 200" role="img" [attr.aria-label]="'Curva apertura-caudal. A ' + apertura() + ' % el caudal es ' + fmt(r.caudalM3s, 0) + ' metros cúbicos por segundo'">
            @for (t of curva().ticksY; track t.v) {
              <line [attr.x1]="44" x2="510" [attr.y1]="t.y" [attr.y2]="t.y" class="grid" />
              <text x="38" [attr.y]="t.y + 4" text-anchor="end" class="eje">{{ t.texto }}</text>
            }
            @for (p of [0, 20, 40, 60, 80, 100]; track p) {
              <text [attr.x]="curva().px(p)" y="196" text-anchor="middle" class="eje">{{ p }} %</text>
            }
            <line [attr.x1]="curva().px(40)" [attr.x2]="curva().px(40)" y1="8" y2="176" class="limite" />
            <text [attr.x]="curva().px(40) + 4" y="18" class="eje">Límite sin evacuación</text>
            <path [attr.d]="curva().d" class="linea" />
            <circle [attr.cx]="curva().px(apertura())" [attr.cy]="curva().py(r.caudalM3s)" r="5" class="punto" />
          </svg>
        } @else { <p class="ayuda">Elija una compuerta para calcular.</p> }
      </aq-panel>

      <aq-panel class="c6" titulo="Zonas afectadas aguas abajo" req="RF-04 RF-13">
        <div class="desplazable"><table class="datos">
          <thead><tr><th>Zona</th><th>Riesgo</th><th class="num">Llegada</th><th class="num">Lámina</th></tr></thead>
          <tbody>
            @for (z of resultado()?.zonasAfectadas ?? []; track z.zonaId) {
              <tr><td>{{ z.nombre }}</td><td><aq-estado [valor]="z.nivelRiesgo" /></td><td class="num">{{ z.tiempoLlegadaMin }} min</td><td class="num">{{ z.alturaLaminaM | num: 2 }} m</td></tr>
            } @empty { <tr><td colspan="4" class="ayuda">Ninguna zona afectada con este escenario.</td></tr> }
          </tbody>
        </table></div>
      </aq-panel>

      <aq-panel class="c6" titulo="Mapa del escenario" req="RF-13">
        <aq-mapa-zonas [zonas]="zonasMapa()" [alto]="260" />
      </aq-panel>

      <aq-panel class="c12" titulo="Comparación de escenarios" subtitulo="Hasta 4 escenarios guardados en esta sesión" req="RF-04 RF-12">
        <div class="desplazable"><table class="datos">
          <thead><tr><th>#</th><th>Compuerta</th><th class="num">Apertura</th><th class="num">Nivel</th><th class="num">Caudal</th><th class="num">Zonas</th><th class="num">Primera llegada</th><th></th></tr></thead>
          <tbody>
            @for (e of escenarios(); track e.id) {
              <tr><td>{{ e.id }}</td><td>{{ e.compuerta }}</td><td class="num">{{ e.aperturaPct }} %</td><td class="num">{{ e.nivelM | num: 2 }} m</td>
                <td class="num">{{ e.caudalM3s | num: 0 }} m³/s</td><td class="num">{{ e.zonas }}</td>
                <td class="num">{{ e.primeraLlegadaMin === null ? '—' : e.primeraLlegadaMin + ' min' }}</td>
                <td><button class="btn btn-texto" type="button" (click)="quitar(e.id)">Quitar</button></td></tr>
            } @empty { <tr><td colspan="8" class="ayuda">Guarde escenarios para compararlos aquí.</td></tr> }
          </tbody>
        </table></div>
      </aq-panel>
    </div>
  `,
  styles: `
    .intro { color:var(--tinta-2); }
    .rejilla { display:grid; grid-template-columns:repeat(12, 1fr); gap:12px; }
    .c4 { grid-column: span 4; } .c8 { grid-column: span 8; } .c6 { grid-column: span 6; } .c12 { grid-column: span 12; }
    @media (max-width: 1100px) { .c4, .c8, .c6 { grid-column: span 12; } }
    /* Teléfono (ADR-09 paso 5): diseño para menos de 600 px */
    @media (max-width: 600px) { .kpis { grid-template-columns:1fr; } }
    .desplazable { overflow-x:auto; -webkit-overflow-scrolling:touch; }
    input[type='range'] { width:100%; accent-color: var(--accion); }
    .kpis { display:grid; grid-template-columns:repeat(3, 1fr); gap:10px; margin-bottom:8px; }
    .curva { width:100%; height:auto; }
    .grid { stroke: var(--grid); } .eje { fill: var(--tinta-3); font: 500 11px var(--fuente-datos); }
    .limite { stroke: var(--advertencia); stroke-dasharray: 5 4; }
    .linea { fill:none; stroke: var(--serie-1); stroke-width:2; }
    .punto { fill: var(--serie-1); stroke: var(--panel); stroke-width:2; }
    .ayuda { color:var(--tinta-3); font-size:var(--t-sm); }
    .error { color:var(--critico); }
  `,
})
export class SimulacionPage {
  protected readonly consola = inject(ConsolaStore);
  private readonly compuertas = inject(CompuertasPort);
  private readonly alertas = inject(AlertasPort);
  protected readonly fmt = num;

  protected readonly compuertaId = signal<string>('');
  protected readonly apertura = signal(30);
  protected readonly nivelManual = signal<number | null>(null);
  protected readonly resultado = signal<SimulacionDto | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly escenarios = signal<Escenario[]>([]);
  private readonly zonas = signal<ZonaRiesgoDto[]>([]);
  private n = 0;
  private temporizador: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    void this.alertas.zonas().then((z) => this.zonas.set(z)).catch(() => undefined);
    effect(() => {
      if (!this.compuertaId() && this.consola.compuertas().length) this.compuertaId.set(this.consola.compuertas()[0]!.id);
    });
    // Recalcula 250 ms después del último cambio del deslizador (no una llamada por píxel).
    effect(() => {
      const id = this.compuertaId();
      const a = this.apertura();
      this.nivelManual();
      if (!id) return;
      untracked(() => {
        if (this.temporizador) clearTimeout(this.temporizador);
        this.temporizador = setTimeout(() => void this.calcular(id, a), 250);
      });
    });
  }

  protected readonly zonasMapa = computed(() => {
    const afectadas = new Set(this.resultado()?.zonasAfectadas.map((z) => z.zonaId) ?? []);
    const embalse = this.consola.compuertas().find((c) => c.id === this.compuertaId())?.embalseId;
    return this.zonas()
      .filter((z) => z.embalseId === embalse)
      .map((z) => ({ ...z, alertaActiva: afectadas.has(z.id) ? { id: 'sim', estado: 'EMITIDA' as const } : null }));
  });

  protected readonly curva = computed(() => {
    const r = this.resultado();
    const max = Math.max(1, ...(r?.curva.map((p) => p.caudalM3s) ?? [1]));
    const px = (a: number) => 44 + (a / 100) * 466;
    const py = (q: number) => 176 - (q / max) * 160;
    const paso = max > 1000 ? 500 : max > 400 ? 200 : max > 100 ? 50 : 20;
    const ticksY = Array.from({ length: Math.floor(max / paso) + 1 }, (_, i) => ({ v: i * paso, y: py(i * paso), texto: num(i * paso, 0) }));
    const d = (r?.curva ?? []).map((p, i) => `${i ? 'L' : 'M'}${px(p.aperturaPct).toFixed(1)},${py(p.caudalM3s).toFixed(1)}`).join('');
    return { px, py, d, ticksY };
  });

  protected alternarNivel(activo: boolean) {
    const c = this.consola.compuertas().find((x) => x.id === this.compuertaId());
    const e = this.consola.embalses().find((x) => x.embalse.id === c?.embalseId);
    this.nivelManual.set(activo ? Math.round((e?.nivelActualM ?? 100) * 10) / 10 : null);
  }

  protected guardarEscenario() {
    const r = this.resultado();
    if (!r) return;
    const c = this.consola.compuertas().find((x) => x.id === r.compuertaId);
    this.escenarios.update((l) => [
      ...l.slice(-3),
      { id: ++this.n, compuerta: c?.codigo ?? '', aperturaPct: r.aperturaPct, nivelM: r.nivelEmbalseM, caudalM3s: r.caudalM3s, zonas: r.zonasAfectadas.length, primeraLlegadaMin: r.zonasAfectadas[0]?.tiempoLlegadaMin ?? null },
    ]);
  }

  protected quitar(id: number) {
    this.escenarios.update((l) => l.filter((e) => e.id !== id));
  }

  private async calcular(id: string, apertura: number) {
    try {
      const r = await this.compuertas.simular(id, apertura);
      // Nivel hipotético: se escala con la misma relación Q ∝ √h del orificio para la vista previa.
      const nm = this.nivelManual();
      this.resultado.set(nm === null ? r : await this.conNivel(r, nm));
      this.error.set(null);
    } catch (e) {
      this.error.set(comoErrorApp(e).message);
    }
  }

  private async conNivel(r: SimulacionDto, nivel: number): Promise<SimulacionDto> {
    const c = this.consola.compuertas().find((x) => x.id === r.compuertaId);
    if (!c) return r;
    const { caudalCompuerta, propagar } = await import('@dominio/hydraulic-simulation/domain/hidraulica');
    const curva = r.curva.map((p) => ({ aperturaPct: p.aperturaPct, caudalM3s: caudalCompuerta(c, p.aperturaPct, nivel).caudalM3s }));
    const q = caudalCompuerta(c, r.aperturaPct, nivel);
    const zonas = this.zonas().filter((z) => z.embalseId === c.embalseId).map((z) => ({ zonaId: z.id, nombre: z.nombre, nivelRiesgo: z.nivelRiesgo, distanciaPresaKm: z.distanciaPresaKm }));
    return { ...r, nivelEmbalseM: nivel, caudalM3s: q.caudalM3s, velocidadMs: q.velocidadMs, curva, zonasAfectadas: propagar(q.caudalM3s, zonas) };
  }
}
