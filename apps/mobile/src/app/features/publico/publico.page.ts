import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonRefresher,
  IonRefresherContent,
  IonTitle,
  IonToolbar,
  type RefresherCustomEvent,
} from '@ionic/angular/standalone';
import type { SemaforoPublicoDto } from '@aquadam/contracts';
import { PublicoPort, type ZonaPublica } from '../../core/ports';
import { SesionStore } from '../../core/sesion.store';
import { EtiquetaPipe, HaceCuantoPipe, NumPipe } from '../../shared/formato';
import { MapaZonasComponent } from '../../shared/ui/mapa-zonas.component';
import { NivelComponent } from '../../shared/ui/nivel.component';

/**
 * Portal público en el teléfono (RF-11, RF-12, RF-13; RNF-09). Semáforo por embalse con forma + texto,
 * mapa de zonas y lista de zonas (alternativa accesible al mapa). Se actualiza cada minuto y al deslizar.
 */
@Component({
  selector: 'aqm-publico',
  standalone: true,
  imports: [
    RouterLink, EtiquetaPipe, HaceCuantoPipe, NumPipe, MapaZonasComponent, NivelComponent,
    IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonContent, IonRefresher, IonRefresherContent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-title><span class="marca">AquaDam</span></ion-title>
        <ion-buttons slot="end">
          @if (sesion.usuario(); as u) {
            <ion-button (click)="salir()">Salir</ion-button>
          } @else {
            <ion-button routerLink="/acceso">Acceso</ion-button>
          }
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content>
      <ion-refresher slot="fixed" (ionRefresh)="refrescar($event)"><ion-refresher-content /></ion-refresher>
      <div class="contenido">
        @if (sesion.usuario(); as u) {
          <p class="sesion" role="status" data-req="RF-01">Sesión iniciada: <b>{{ u.nombre }}</b> · {{ u.rol | etiqueta }}</p>
        }
        <h1>Estado de los embalses</h1>
        <p class="sub">Nivel de agua de las represas y avisos para quienes viven aguas abajo.</p>

        @if (error()) { <p class="aviso-error" role="alert">{{ error() }}</p> }

        <section class="semaforos" data-req="RF-11 RNF-09" aria-label="Semáforo por embalse">
          @for (s of semaforos(); track s.embalseId) {
            <article class="tarjeta" [attr.data-embalse]="s.nombre" [attr.data-nivel]="s.semaforo">
              <h2>{{ s.nombre }}</h2>
              <p class="rio">{{ s.rio }}</p>
              <aqm-nivel class="estado" [nivel]="s.semaforo" [tam]="36" />
              <p class="mensaje">{{ s.mensaje }}</p>
              <dl>
                <div><dt>Nivel</dt><dd class="dato">{{ s.nivelActualM | num: 2 }} m</dd></div>
                <div><dt>Llenado</dt><dd class="dato">{{ s.porcentajeLlenado | num: 1 }} %</dd></div>
                <div><dt>Actualizado</dt><dd>{{ s.actualizadoEn | haceCuanto }}</dd></div>
              </dl>
            </article>
          } @empty {
            @if (!error()) { <p class="cargando">Cargando el estado de los embalses…</p> }
          }
        </section>

        <section class="zonas" data-req="RF-11 RF-13" aria-labelledby="t-zonas">
          <h2 id="t-zonas">Zonas de riesgo y evacuación</h2>
          <p class="sub">Toque una zona en el mapa o en la lista para ver por dónde evacuar.</p>
          <aqm-mapa-zonas [zonas]="zonas()" [alto]="280" [seleccionada]="zonaSel()?.id ?? null" (zonaClic)="seleccionar($event)" />
          @if (zonaSel(); as z) {
            <article class="detalle" aria-live="polite">
              <h3>{{ z.nombre }}</h3>
              <p>{{ z.nivelRiesgo | etiqueta }} · {{ z.distanciaPresaKm | num: 1 }} km de la presa</p>
              @if (z.alertaActiva) { <p class="alerta"><b>{{ z.alertaActiva.estado | etiqueta }}</b></p> }
              <h4>Rutas y puntos de encuentro</h4>
              <ol>@for (r of z.rutasEvacuacion; track r) { <li>{{ r }}</li> }</ol>
            </article>
          }
          <ul class="lista">
            @for (z of zonas(); track z.id) {
              <li>
                <button type="button" class="btn ancho" [class.sel]="z.id === zonaSel()?.id" [attr.aria-pressed]="z.id === zonaSel()?.id" (click)="seleccionar(z.id)">
                  <span>{{ z.nombre }}</span><small>{{ z.nivelRiesgo | etiqueta }}</small>
                </button>
              </li>
            }
          </ul>
        </section>

        <section class="claves" data-req="RF-12" aria-labelledby="t-claves">
          <h2 id="t-claves">Qué significa cada nivel</h2>
          <ul>
            <li><aqm-nivel nivel="VERDE" [tam]="22" /> El embalse opera con normalidad.</li>
            <li><aqm-nivel nivel="AMARILLO" [tam]="22" /> El nivel sube. Revise sus rutas de evacuación.</li>
            <li><aqm-nivel nivel="NARANJA" [tam]="22" /> Prepárese para evacuar si vive en zona de riesgo.</li>
            <li><aqm-nivel nivel="ROJO" [tam]="22" /> Siga las instrucciones de evacuación de su zona.</li>
          </ul>
        </section>
      </div>
    </ion-content>
  `,
  styles: `
    .marca { font:600 var(--t-md) var(--fuente-datos); }
    .sesion { background:var(--accion-suave); padding:8px 12px; border-radius:var(--radio); font-size:var(--t-sm); }
    .sub { color:var(--tinta-2); margin:6px 0 14px; }
    .semaforos { display:grid; gap:12px; }
    .tarjeta { background:var(--panel); border:1px solid var(--linea); border-radius:var(--radio); padding:14px; }
    .tarjeta h2 { font-size:var(--t-lg); }
    .estado { display:block; margin-top:10px; font-size:var(--t-md); }
    .rio { color:var(--tinta-3); margin:2px 0 0; font-size:var(--t-sm); }
    .mensaje { margin:10px 0 0; }
    dl { display:grid; grid-template-columns:repeat(3, 1fr); gap:8px; margin:10px 0 0; }
    dt { font-size:var(--t-xs); color:var(--tinta-3); } dd { margin:0; font-size:var(--t-md); }
    .cargando { color:var(--tinta-3); }
    .zonas, .claves { margin-top:24px; }
    .detalle { margin-top:12px; background:var(--panel); border:1px solid var(--linea); border-radius:var(--radio); padding:12px 14px; }
    .detalle h4 { margin:10px 0 4px; font-size:var(--t-sm); }
    .detalle ol { margin:0; padding-left:20px; }
    .alerta { border-left:4px solid var(--serio); padding-left:8px; }
    .lista { list-style:none; padding:0; margin:12px 0 0; display:grid; gap:8px; }
    .lista .btn { justify-content:space-between; }
    .lista .btn.sel { border-color:var(--accion); border-width:2px; }
    .lista small { color:var(--tinta-3); }
    .claves ul { list-style:none; padding:0; margin:10px 0 0; display:grid; gap:10px; }
    .claves li { background:var(--panel); padding:10px 12px; border-radius:var(--radio); display:grid; gap:4px; font-size:var(--t-sm); }
  `,
})
export class PublicoPage {
  private readonly publico = inject(PublicoPort);
  protected readonly sesion = inject(SesionStore);
  protected readonly semaforos = signal<SemaforoPublicoDto[]>([]);
  protected readonly zonas = signal<ZonaPublica[]>([]);
  protected readonly zonaSel = signal<ZonaPublica | null>(null);
  protected readonly error = signal<string | null>(null);

  constructor() {
    void this.cargar();
    const t = setInterval(() => void this.cargar(), 60_000);
    inject(DestroyRef).onDestroy(() => clearInterval(t));
  }

  protected seleccionar(id: string) {
    this.zonaSel.set(this.zonas().find((z) => z.id === id) ?? null);
  }

  protected async refrescar(ev: RefresherCustomEvent) {
    await this.cargar();
    await ev.target.complete();
  }

  protected salir() {
    void this.sesion.cerrar('usuario');
  }

  private async cargar() {
    try {
      const [s, z] = await Promise.all([this.publico.semaforo(), this.publico.zonas()]);
      this.semaforos.set(s);
      this.zonas.set(z);
      this.error.set(null);
    } catch {
      this.error.set('No se pudo actualizar el estado. Se muestran los últimos datos disponibles; deslice hacia abajo para reintentar.');
    }
  }
}
