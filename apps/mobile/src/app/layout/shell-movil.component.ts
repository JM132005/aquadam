import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter, map } from 'rxjs';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonFooter,
  IonHeader,
  IonMenu,
  IonMenuButton,
  IonMenuToggle,
  IonTitle,
  IonToolbar,
} from '@ionic/angular/standalone';
import {
  AvisosService,
  CONFIG_CONSOLA,
  ConsolaStore,
  ControlCaosComponent,
  EtiquetaPipe,
  HaceCuantoPipe,
  IconoComponent,
  MENU_CONSOLA,
  SesionStore,
  TemaService,
  TrazaService,
  OrigenDatosComponent,
} from '@aquadam/consola';

/**
 * Marco Ionic de la consola (ADR-09, paso 3). Lo mismo que el marco de escritorio, adaptado al teléfono:
 *  - ion-menu lateral con el MISMO menú de la web, filtrado por los permisos del rol.
 *  - Barra de alarmas SIEMPRE visible en ion-header (lo más grave primero); al tocarla, la lista para reconocer.
 *  - Las vistas de @aquadam/consola dentro de ion-content (desplazamiento nativo).
 *  - Turno día / turno noche, requisitos visibles y cierre de sesión en el pie del menú.
 */
@Component({
  selector: 'aqm-shell-movil',
  standalone: true,
  imports: [
    RouterOutlet, RouterLink, RouterLinkActive, IconoComponent, EtiquetaPipe, HaceCuantoPipe, ControlCaosComponent, OrigenDatosComponent,
    IonMenu, IonHeader, IonToolbar, IonTitle, IonContent, IonFooter, IonButtons, IonButton, IonMenuButton, IonMenuToggle,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-menu contentId="principal" type="overlay" aria-label="Menú de la consola">
      <ion-header>
        <ion-toolbar>
          <div class="marca">
            <svg width="26" height="26" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="6" fill="var(--accion)"/><path d="M7 24h18M10 24V11l6-3v16M16 14h7" stroke="var(--panel)" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>
            <span>AquaDam<small>Control</small></span>
          </div>
        </ion-toolbar>
      </ion-header>
      <ion-content>
        <p class="quien">{{ sesion.usuario()?.nombre }}<small>{{ sesion.usuario()?.rol | etiqueta }}</small></p>
        <nav aria-label="Navegación principal">
          @for (e of menu(); track e.ruta) {
            <ion-menu-toggle [autoHide]="false">
              <a [routerLink]="e.ruta" routerLinkActive="activo" [attr.data-req]="e.req"><aq-icono [nombre]="e.icono" /><span>{{ e.texto }}</span></a>
            </ion-menu-toggle>
          }
        </nav>
      </ion-content>
      <ion-footer>
        <div class="pie-menu">
          <button class="btn btn-texto" type="button" (click)="tema.alternar()" data-req="RNF-08">
            <aq-icono [nombre]="tema.tema() === 'dia' ? 'luna' : 'sol'" /><span>{{ tema.tema() === 'dia' ? 'Turno noche' : 'Turno día' }}</span></button>
          <button class="btn btn-texto" type="button" (click)="traza.alternar()" [attr.aria-pressed]="traza.activo()">
            <aq-icono nombre="traza" /><span>{{ traza.activo() ? 'Ocultar requisitos' : 'Ver requisitos' }}</span></button>
          <ion-menu-toggle [autoHide]="false">
            <button class="btn btn-texto" type="button" (click)="sesion.cerrar()"><aq-icono nombre="salir" /><span>Cerrar sesión</span></button>
          </ion-menu-toggle>
          <span class="version num">v{{ version }}</span>
        </div>
      </ion-footer>
    </ion-menu>

    <div class="ion-page" id="principal">
      <ion-header>
        <ion-toolbar>
          <ion-buttons slot="start"><ion-menu-button aria-label="Abrir menú" /></ion-buttons>
          <ion-title>{{ titulo() }}</ion-title>
          <ion-buttons slot="end">
            <span class="estado-con" [class]="'estado-con c-' + consola.conexion()" role="status" [attr.aria-label]="textoConexion()" [title]="textoConexion()">
              <span class="punto"></span><span class="txt">{{ textoConexion() }}</span>
            </span>
            <ion-button (click)="tema.alternar()" [attr.aria-label]="tema.tema() === 'dia' ? 'Cambiar a turno noche' : 'Cambiar a turno día'">
              <aq-icono [nombre]="tema.tema() === 'dia' ? 'luna' : 'sol'" />
            </ion-button>
          </ion-buttons>
        </ion-toolbar>
        <div class="barra" data-req="RF-13 RNF-04">
          <button type="button" class="banda" [class]="'banda b-' + (alarmaPrincipal()?.severidad ?? 'ninguna')" (click)="verAlarmas.set(!verAlarmas())"
                  [attr.aria-expanded]="verAlarmas()" aria-controls="lista-alarmas">
            @if (alarmaPrincipal(); as a) {
              <aq-icono [nombre]="a.severidad" />
              <span class="texto">{{ a.texto }}</span>
              <span class="cuenta num">{{ consola.alarmas().length }}@if (consola.sinReconocer().length) { · {{ consola.sinReconocer().length }} sin rec. }</span>
            } @else {
              <aq-icono nombre="ok" /><span class="texto">Sin alarmas activas</span>
            }
          </button>
        </div>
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
                  <span class="acciones">
                    <button class="btn btn-texto" type="button" (click)="ir(a.ruta)">Ver</button>
                    @if (!consola.reconocidas().has(a.id)) { <button class="btn" type="button" (click)="consola.reconocer(a.id)">Reconocer</button> }
                  </span>
                </li>
              } @empty { <li class="vacio">No hay alarmas activas.</li> }
            </ul>
          </section>
        }
      </ion-header>

      <ion-content>
        <main class="area" tabindex="-1"><aq-origen-datos /><router-outlet /></main>
      </ion-content>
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
    :host { position:absolute; inset:0; display:block; }
    .marca { display:flex; align-items:center; gap:10px; padding:0 16px; font:600 var(--t-md)/1 var(--fuente-datos); }
    .marca small { display:block; font-size:var(--t-xs); color:var(--tinta-3); font-weight:500; margin-top:2px; }
    .quien { margin:12px 16px 4px; font-weight:600; } .quien small { display:block; font-weight:500; color:var(--tinta-3); font-size:var(--t-xs); }
    nav { display:flex; flex-direction:column; padding:6px 8px; gap:2px; }
    nav a { display:flex; align-items:center; gap:12px; min-height:44px; padding:0 12px; border-radius:var(--radio); color:var(--tinta-2); text-decoration:none; font-weight:500; }
    nav a.activo { background:var(--accion-suave); color:var(--tinta); box-shadow: inset 3px 0 0 var(--accion); }
    .pie-menu { display:flex; flex-direction:column; align-items:stretch; padding:6px 8px calc(6px + env(safe-area-inset-bottom)); background:var(--panel); border-top:1px solid var(--linea-suave); }
    .pie-menu .btn { justify-content:flex-start; min-height:44px; color:var(--tinta-2); width:100%; }
    .version { color:var(--tinta-3); font-size:11px; padding:4px 12px; }
    ion-title { font:600 var(--t-md) var(--fuente-datos); }
    .estado-con { display:flex; align-items:center; gap:6px; font-size:var(--t-xs); color:var(--tinta-2); padding:0 4px; }
    .estado-con .txt { display:none; }
    .estado-con .punto { width:10px; height:10px; border-radius:50%; background:var(--tinta-3); }
    .c-CONECTADO .punto { background:var(--normal-ok); }
    .c-RECONECTANDO .punto { background:var(--advertencia); }
    .c-DESCONECTADO .punto { background:var(--critico); } .c-DESCONECTADO .txt { display:inline; color:var(--critico); }
    .barra { padding:6px 8px; background:var(--planta); border-bottom:1px solid var(--linea); }
    .banda { all:unset; box-sizing:border-box; width:100%; min-height:44px; display:flex; align-items:center; gap:8px; padding:6px 10px; border-radius:var(--radio); cursor:pointer; border:1px solid var(--linea); background:var(--panel); font-size:var(--t-sm); }
    .banda:focus-visible { outline:2px solid var(--accion); }
    .banda .texto { font-weight:600; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
    .banda .cuenta { margin-left:auto; white-space:nowrap; opacity:.85; }
    .b-critico { background:var(--critico); border-color:var(--critico); color:#fff; }
    .b-serio { background:var(--serio); border-color:var(--serio); color:#1a0d05; }
    .b-advertencia { background:var(--advertencia); border-color:var(--advertencia); color:var(--tinta-sobre-advertencia); }
    .b-ninguna { color:var(--tinta-2); }
    .lista-alarmas { background:var(--panel); border-bottom:1px solid var(--linea); max-height:50vh; overflow:auto; }
    .lista-alarmas header { display:flex; justify-content:space-between; align-items:center; padding:8px 12px; border-bottom:1px solid var(--linea-suave); }
    .lista-alarmas ul { list-style:none; margin:0; padding:0; }
    .lista-alarmas li { display:grid; grid-template-columns:22px 1fr; gap:4px 10px; align-items:start; padding:8px 12px; border-bottom:1px solid var(--linea-suave); }
    .lista-alarmas li small { display:block; color:var(--tinta-3); }
    .lista-alarmas .acciones { grid-column:2; display:flex; gap:8px; }
    .lista-alarmas li.s-critico aq-icono { color:var(--critico); } .lista-alarmas li.s-serio aq-icono { color:var(--serio); } .lista-alarmas li.s-advertencia aq-icono { color:#b07a00; }
    .lista-alarmas li.sin-reconocer { background:var(--panel-alto); box-shadow: inset 3px 0 0 var(--critico); }
    .lista-alarmas .vacio { display:block; color:var(--tinta-3); }
    .area { display:block; padding:12px; padding-bottom:calc(72px + env(safe-area-inset-bottom)); outline:none; }
    .avisos { position:fixed; left:12px; right:12px; bottom:calc(12px + env(safe-area-inset-bottom)); display:flex; flex-direction:column; gap:8px; z-index:40; pointer-events:none; }
    .aviso { pointer-events:auto; display:flex; gap:8px; align-items:flex-start; padding:10px 12px; border-radius:var(--radio); background:var(--panel-alto); border:1px solid var(--linea); font-size:var(--t-sm); box-shadow:0 2px 8px rgb(0 0 0 / .15); }
    .aviso small { display:block; color:var(--tinta-3); }
    .a-error { border-left:4px solid var(--critico); } .a-exito { border-left:4px solid var(--normal-ok); } .a-info { border-left:4px solid var(--accion); }
  `,
})
export class ShellMovilComponent {
  protected readonly sesion = inject(SesionStore);
  protected readonly consola = inject(ConsolaStore);
  protected readonly traza = inject(TrazaService);
  protected readonly tema = inject(TemaService);
  protected readonly avisos = inject(AvisosService);
  private readonly router = inject(Router);
  private readonly config = inject(CONFIG_CONSOLA);
  protected readonly version = this.config.version;
  protected readonly esMock = this.config.adaptadores === 'mock';
  protected readonly verAlarmas = signal(false);

  protected readonly menu = computed(() => MENU_CONSOLA.filter((e) => this.sesion.tiene(e.permiso)));
  protected readonly alarmaPrincipal = computed(() => this.consola.alarmas().at(0) ?? null);
  protected readonly textoConexion = computed(() =>
    ({ CONECTADO: 'En vivo', RECONECTANDO: 'Reconectando…', DESCONECTADO: 'Sin conexión en vivo' })[this.consola.conexion()],
  );

  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    { initialValue: this.router.url },
  );
  /** Título de la barra: la entrada del menú de la vista actual. */
  protected readonly titulo = computed(() => {
    const u = this.url().split('?')[0] ?? '';
    return MENU_CONSOLA.find((e) => u === e.ruta || u.startsWith(e.ruta + '/'))?.texto ?? 'AquaDam';
  });

  constructor() {
    this.consola.iniciar(inject(DestroyRef));
  }

  protected ir(ruta: string[]): void {
    this.verAlarmas.set(false);
    void this.router.navigate(ruta);
  }
}
