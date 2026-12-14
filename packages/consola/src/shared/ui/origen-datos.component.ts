import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CONFIG_CONSOLA } from '../../core/config';

/**
 * Dice, siempre a la vista, de dónde salen los datos: del servidor (con su dirección) o simulados dentro de la app.
 * Evita confundir el modo demo con una conexión real (RNF-10).
 */
@Component({
  selector: 'aq-origen-datos',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (simulado) {
      <p class="origen demo" role="status" data-testid="origen-datos" data-origen="simulado"><b>Modo demo:</b> datos simulados dentro de esta app, no del servidor.</p>
    } @else {
      <p class="origen" data-testid="origen-datos" data-origen="servidor">Datos del servidor: <code>{{ servidor }}</code></p>
    }
  `,
  styles: `
    .origen { margin:0 0 8px; padding:4px 10px; font-size:var(--t-xs); color:var(--tinta-3); overflow-wrap:anywhere; }
    .origen.demo { color:#1b1b1b; background:var(--advertencia); border-radius:var(--radio); }
  `,
})
export class OrigenDatosComponent {
  private readonly config = inject(CONFIG_CONSOLA);
  protected readonly simulado = this.config.adaptadores === 'mock';
  protected readonly servidor = this.config.apiUrl.replace(/\/api\/v1$/, '') || location.origin;
}
