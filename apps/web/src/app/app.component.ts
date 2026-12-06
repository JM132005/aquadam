import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { TemaService, TrazaService } from '@aquadam/consola';

@Component({
  selector: 'aq-root',
  standalone: true,
  imports: [RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '<router-outlet />',
})
export class AppComponent {
  // Se instancian al arrancar: aplican el tema guardado y registran el atajo Alt+Shift+R.
  protected readonly tema = inject(TemaService);
  protected readonly traza = inject(TrazaService);
}
