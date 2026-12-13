import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { IonContent } from '@ionic/angular/standalone';

/**
 * Marco del portal público y del acceso en el teléfono: las MISMAS vistas de la web (@aquadam/consola)
 * dentro de un ion-content, que da el desplazamiento nativo y respeta los márgenes seguros.
 */
@Component({
  selector: 'aqm-marco-publico',
  standalone: true,
  imports: [IonContent, RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<ion-content><div class="seguro"><router-outlet /></div></ion-content>`,
  styles: `
    :host { position:absolute; inset:0; display:block; }
    .seguro { padding-top:env(safe-area-inset-top); padding-bottom:env(safe-area-inset-bottom); }
  `,
})
export class MarcoPublicoComponent {}
