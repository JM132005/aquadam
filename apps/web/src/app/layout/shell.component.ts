import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import type { Permiso } from '@aquadam/contracts';
import { SesionStore } from '../core/sesion.store';
import { TrazaService } from '../core/traza';
import { TemaService } from '../core/tema.service';
import { AvisosService } from '../core/avisos.service';
import { ConsolaStore } from '../application/consola.store';
import { IconoComponent } from '../shared/ui/icono.component';
import { EtiquetaPipe, HaceCuantoPipe } from '../shared/formato';
import { environment } from '../../environments/environment';
import { ControlCaosComponent } from './control-caos.component';

interface Entrada {
  ruta: string;
  texto: string;
  icono: string;
  permiso: Permiso;
  req: string;
}

const MENU: Entrada[] = [
  { ruta: '/consola/tablero', texto: 'Tablero', icono: 'tablero', permiso: 'TABLERO_VER', req: 'RF-12' },
  { ruta: '/consola/embalses', texto: 'Embalses y sensores', icono: 'presa', permiso: 'LECTURAS_VER', req: 'RF-11' },
  { ruta: '/consola/compuertas', texto: 'Compuertas', icono: 'compuerta', permiso: 'LECTURAS_VER', req: 'RF-06' },
  { ruta: '/consola/maniobras', texto: 'Maniobras', icono: 'maniobra', permiso: 'TABLERO_VER', req: 'RF-06 RF-11' },
  { ruta: '/consola/simulacion', texto: 'Simulación de caudales', icono: 'ola', permiso: 'MANIOBRA_SIMULAR', req: 'RF-04' },
  { ruta: '/consola/alertas', texto: 'Alertas y evacuación', icono: 'alerta', permiso: 'ALERTA_VER', req: 'RF-13' },
  { ruta: '/consola/indicadores', texto: 'Indicadores', icono: 'indicadores', permiso: 'INDICADORES_VER', req: 'RF-12' },
  { ruta: '/consola/usuarios', texto: 'Usuarios', icono: 'usuarios', permiso: 'USUARIOS_GESTIONAR', req: 'RF-03' },
  { ruta: '/consola/auditoria', texto: 'Auditoría', icono: 'auditoria', permiso: 'AUDITORIA_VER', req: 'RF-10' },
];

/**
 * Marco de la consola: barra de alarmas SIEMPRE visible arriba (lo más grave primero),
 * navegación lateral filtrada por permisos y área de trabajo.
 */
@Component({
  selector: 'aq-shell',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, IconoComponent, EtiquetaPipe, HaceCuantoPipe, ControlCaosComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a class="saltar" href="#principal">Saltar al contenido</a>
    <div class="marco" [class.rail-abierto]="menuAbierto()">
      <aside class="rail">
        <div class="marca">
          <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="6" fill="var(--accion)"/><path d="M7 24h18M10 24V11l6-3v16M16 14h7" stroke="var(--panel)" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>
          <span>AquaDam<small>Control</small></span>
        </div>
        <nav aria-label="Navegación principal">
          @for (e of menu(); track e.ruta) {
            <a [routerLink]="e.ruta" routerLinkActive="activo" [attr.data-req]="e.req" (click)="menuAbierto.set(false)">
              <aq-icono [nombre]="e.icono" /><span>{{ e.texto }}</span>
            </a>
          }
        </nav>
        <div class="pie-rail">
          <button class="btn btn-texto" type="button" (click)="traza.alternar()" [attr.aria-pressed]="traza.activo()" title="Alt+Shift+R">
            <aq-icono nombre="traza" /><span>{{ traza.activo() ? 'Ocultar requisitos' : 'Ver requisitos' }}</span></button>
          <button class="btn btn-texto" type="button" (click)="tema.alternar()">
            <aq-icono [nombre]="tema.tema() === 'dia' ? 'luna' : 'sol'" /><span>{{ tema.tema() === 'dia' ? 'Turno noche' : 'Turno día' }}</span></button>
          <span class="version num">v{{ version }}</span>
        </div>
      </aside>

      <div class="area">
        <header class="barra" data-req="RF-13 RNF-04">
          <button class="btn btn-texto hamburguesa" type="button" (click)="menuAbierto.set(!menuAbierto())" aria-label="Menú"><aq-icono nombre="menu" /></button>
          <button type="button" class="banda" [class]="'banda b-' + (alarmaPrincipal()?.severidad ?? 'ninguna')" (click)="verAlarmas.set(!verAlarmas())"
                  [attr.aria-expanded]="verAlarmas()" aria-controls="lista-alarmas">
            @if (alarmaPrincipal(); as a) {
              <aq-icono [nombre]="a.severidad" />
              <span class="texto">{{ a.texto }}</span>
              <span class="cuenta num">{{ consola.alarmas().length }} activa{{ consola.alarmas().length === 1 ? '' : 's' }}
                @if (consola.sinReconocer().length) { · {{ consola.sinReconocer().length }} sin reconocer }</span>
            } @else {
              <aq-icono nombre="ok" /><span class="texto">Sin alarmas activas</span>
            }
          </button>
          <div class="estado-con" [class]="'estado-con c-' + consola.conexion()" role="status">
            <span class="punto"></span>{{ textoConexion() }}
            @if (consola.actualizadoEn()) { <small>· {{ consola.actualizadoEn() | haceCuanto }}</small> }
          </div>
          <div class="usuario">
            <span>{{ sesion.usuario()?.nombre }}<small>{{ sesion.usuario()?.rol | etiqueta }}</small></span>
            <button class="btn btn-texto" type="button" (click)="sesion.cerrar()" aria-label="Cerrar sesión" title="Cerrar sesión"><aq-icono nombre="salir" /></button>
          </div>
        </header>

        @if (verAlarmas()) {
          <section id="lista-alarmas" class="lista-alarmas" aria-label="Alarmas activas" data-req="RF-13">
            <header><h2>Alarmas activas</h2>
              @if (consola.sinReconocer().length) { <button class="btn btn-texto" type="button" (click)="consola.reconocerTodas()">Reconocer todas</button> }
            </header>
            <ul>
              @for (a of consola.alarmas(); track a.id) {
                <li [class]="'s-' + a.severidad" [class.sin-reconocer]="!consola.reconocidas().has(a.id)">
                  <aq-icono [nombre]="a.severidad" />
                  <div><b>{{ a.texto }}</b><small>{{ a.origen }} · {{ a.desde | haceCuanto }}</small></div>
                  <button class="btn btn-texto" type="button" (click)="ir(a.ruta)">Ver</button>
                  @if (!consola.reconocidas().has(a.id)) { <button class="btn" type="button" (click)="consola.reconocer(a.id)">Reconocer</button> }
                </li>
              } @empty { <li class="vacio">No hay alarmas activas.</li> }
            </ul>
          </section>
        }

        <main id="principal" tabindex="-1"><router-outlet /></main>
      </div>
    </div>

    @if (esMock) { <aq-control-caos /> }

    <div class="avisos" aria-live="polite">
      @for (a of avisos.lista(); track a.id) {
        <div class="aviso" [class]="'aviso a-' + a.tipo">
          <span>{{ a.texto }}@if (a.traceId) { <small> Código de rastreo: {{ a.traceId }}</small> }</span>
          <button class="btn btn-texto" type="button" (click)="avisos.cerrar(a.id)" aria-label="Cerrar aviso"><aq-icono nombre="cerrar" [tam]="14" /></button>
        </div>
      }
    </div>
  `,
  styles: `
    .saltar { position:absolute; left:-999px; } .saltar:focus { left:8px; top:8px; z-index:50; background:var(--panel); padding:6px 10px; }
    .marco { display:grid; grid-template-columns: 232px 1fr; min-height:100vh; }
    .rail { background:var(--panel); border-right:1px solid var(--linea); display:flex; flex-direction:column; position:sticky; top:0; height:100vh; }
    .marca { display:flex; align-items:center; gap:10px; padding:14px 16px; font:600 var(--t-md)/1 var(--fuente-datos); }
    .marca small { display:block; font-size:var(--t-xs); color:var(--tinta-3); font-weight:500; margin-top:2px; }
    nav { display:flex; flex-direction:column; padding:6px 8px; gap:2px; flex:1; overflow:auto; }
    nav a { display:flex; align-items:center; gap:10px; padding:8px 10px; border-radius:var(--radio); color:var(--tinta-2); text-decoration:none; font-weight:500; font-size:var(--t-sm); }
    nav a:hover { background:var(--panel-alto); color:var(--tinta); }
    nav a.activo { background:var(--accion-suave); color:var(--tinta); box-shadow: inset 3px 0 0 var(--accion); }
    .pie-rail { display:flex; flex-direction:column; align-items:flex-start; padding:8px; border-top:1px solid var(--linea-suave); }
    .pie-rail .btn { color:var(--tinta-2); font-size:var(--t-xs); }
    .version { color:var(--tinta-3); font-size:11px; padding:4px 8px; }
    .area { min-width:0; display:flex; flex-direction:column; }
    .barra { position:sticky; top:0; z-index:10; display:flex; align-items:center; gap:12px; padding:8px 16px; background:var(--planta); border-bottom:1px solid var(--linea); }
    .hamburguesa { display:none; }
    .banda { all:unset; flex:1; min-width:0; display:flex; align-items:center; gap:10px; padding:8px 12px; border-radius:var(--radio); cursor:pointer; border:1px solid var(--linea); background:var(--panel); font-size:var(--t-sm); }
    .banda:focus-visible { outline:2px solid var(--accion); }
    .banda .texto { font-weight:600; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
    .banda .cuenta { margin-left:auto; color:inherit; opacity:.85; white-space:nowrap; }
    .b-critico { background:var(--critico); border-color:var(--critico); color:#fff; }
    .b-serio { background:var(--serio); border-color:var(--serio); color:#1a0d05; }
    .b-advertencia { background:var(--advertencia); border-color:var(--advertencia); color:var(--tinta-sobre-advertencia); }
    .b-ninguna { color:var(--tinta-2); }
    .estado-con { display:flex; align-items:center; gap:6px; font-size:var(--t-xs); color:var(--tinta-2); white-space:nowrap; }
    .estado-con .punto { width:8px; height:8px; border-radius:50%; background:var(--tinta-3); }
    .c-CONECTADO .punto { background:var(--normal-ok); }
    .c-RECONECTANDO .punto { background:var(--advertencia); }
    .c-DESCONECTADO { color:var(--critico); } .c-DESCONECTADO .punto { background:var(--critico); }
    .usuario { display:flex; align-items:center; gap:6px; font-size:var(--t-sm); }
    .usuario small { display:block; color:var(--tinta-3); font-size:var(--t-xs); }
    .lista-alarmas { margin:8px 16px 0; background:var(--panel); border:1px solid var(--linea); border-radius:var(--radio); }
    .lista-alarmas header { display:flex; justify-content:space-between; align-items:center; padding:10px 14px; border-bottom:1px solid var(--linea-suave); }
    .lista-alarmas ul { list-style:none; margin:0; padding:0; max-height:300px; overflow:auto; }
    .lista-alarmas li { display:grid; grid-template-columns:22px 1fr auto auto; gap:10px; align-items:center; padding:8px 14px; border-bottom:1px solid var(--linea-suave); }
    .lista-alarmas li small { display:block; color:var(--tinta-3); }
    .lista-alarmas li.s-critico aq-icono { color:var(--critico); } .lista-alarmas li.s-serio aq-icono { color:var(--serio); } .lista-alarmas li.s-advertencia aq-icono { color:#b07a00; }
    .lista-alarmas li.sin-reconocer { background:var(--panel-alto); box-shadow: inset 3px 0 0 var(--critico); }
    .lista-alarmas .vacio { display:block; color:var(--tinta-3); }
    main { padding:16px; outline:none; }
    .avisos { position:fixed; right:16px; bottom:16px; display:flex; flex-direction:column; gap:8px; z-index:40; }
    .aviso { display:flex; gap:8px; align-items:flex-start; max-width:420px; padding:10px 12px; border-radius:var(--radio); background:var(--panel-alto); border:1px solid var(--linea); font-size:var(--t-sm); }
    .aviso small { display:block; color:var(--tinta-3); }
    .a-error { border-left:4px solid var(--critico); } .a-exito { border-left:4px solid var(--normal-ok); } .a-info { border-left:4px solid var(--accion); }
    @media (max-width: 900px) {
      .marco { grid-template-columns: 1fr; }
      .rail { position:fixed; z-index:30; width:260px; transform:translateX(-100%); transition:transform .2s; }
      .rail-abierto .rail { transform:none; }
      .hamburguesa { display:inline-flex; }
      .estado-con small, .usuario span { display:none; }
    }
  `,
})
export class ShellComponent {
  protected readonly sesion = inject(SesionStore);
  protected readonly consola = inject(ConsolaStore);
  protected readonly traza = inject(TrazaService);
  protected readonly tema = inject(TemaService);
  protected readonly avisos = inject(AvisosService);
  private readonly router = inject(Router);
  protected readonly version = environment.version;
  protected readonly esMock = environment.adaptadores === 'mock';
  protected readonly menuAbierto = signal(false);
  protected readonly verAlarmas = signal(false);

  protected readonly menu = computed(() => MENU.filter((e) => this.sesion.tiene(e.permiso)));
  protected readonly alarmaPrincipal = computed(() => this.consola.alarmas().at(0) ?? null);
  protected readonly textoConexion = computed(() =>
    ({ CONECTADO: 'En vivo', RECONECTANDO: 'Reconectando…', DESCONECTADO: 'Sin conexión en vivo' })[this.consola.conexion()],
  );

  constructor() {
    this.consola.iniciar(inject(DestroyRef));
  }

  protected ir(ruta: string[]) {
    this.verAlarmas.set(false);
    void this.router.navigate(ruta);
  }
}
