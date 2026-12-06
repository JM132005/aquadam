import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SesionStore } from '../core/sesion.store';
import { EtiquetaPipe } from '../shared/formato';

@Component({
  selector: 'aq-sin-permiso',
  standalone: true,
  imports: [RouterLink, EtiquetaPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="caja" data-req="RF-02">
      <h1>Esta sección no está disponible para su rol</h1>
      <p>Su rol es <b>{{ sesion.usuario()?.rol | etiqueta }}</b>. Si necesita acceso, pídalo al administrador del sistema.</p>
      <a class="btn" routerLink="/consola">Volver al inicio</a>
    </section>
  `,
  styles: `.caja { max-width:560px; background:var(--panel); border:1px solid var(--linea); border-radius:var(--radio); padding:24px; } p { color:var(--tinta-2); }`,
})
export class SinPermisoPage {
  protected readonly sesion = inject(SesionStore);
}
