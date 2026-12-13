import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { IonApp } from '@ionic/angular/standalone';
import { TemaService, TrazaService } from '@aquadam/consola';

/**
 * Raíz: <ion-app> con un router-outlet de Angular (no ion-router-outlet): las vistas de la consola no son
 * páginas Ionic; cada marco (layout/) pone su ion-header y su ion-content.
 */
@Component({
  selector: 'aqm-root',
  standalone: true,
  imports: [IonApp, RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<ion-app><router-outlet /></ion-app>',
})
export class AppComponent {
  // Se instancian al arrancar, como en la web: aplican el tema día/noche guardado y el atajo de trazabilidad.
  protected readonly tema = inject(TemaService);
  protected readonly traza = inject(TrazaService);
}
