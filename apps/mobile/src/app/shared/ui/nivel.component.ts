import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { NivelSemaforo } from '@aquadam/contracts';
import { ETIQUETAS } from '../formato';

/**
 * Nivel del semáforo con FORMA + TEXTO + color: cada nivel tiene una silueta distinta
 * (círculo, triángulo, rombo, octógono), así se distingue con daltonismo, al sol o en blanco y negro.
 */
@Component({
  selector: 'aqm-nivel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="nivel" [class]="'nivel n-' + nivel()" [attr.data-nivel]="nivel()">
      <svg [attr.width]="tam()" [attr.height]="tam()" viewBox="0 0 24 24" aria-hidden="true">
        @switch (nivel()) {
          @case ('VERDE') { <circle cx="12" cy="12" r="10" /> }
          @case ('AMARILLO') { <path d="M12 2 L23 21 H1 Z" /> }
          @case ('NARANJA') { <path d="M12 1 L23 12 L12 23 L1 12 Z" /> }
          @case ('ROJO') { <path d="M8 1 H16 L23 8 V16 L16 23 H8 L1 16 V8 Z" /> }
        }
      </svg>
      @if (conTexto()) { <span class="texto">{{ texto() }}</span> }
    </span>
  `,
  styles: `
    .nivel { display:inline-flex; align-items:center; gap:8px; font:600 var(--t-base)/1.1 var(--fuente-datos); }
    svg { flex:none; stroke: var(--tinta); stroke-width: 1.5; }
    .n-VERDE svg { fill: var(--normal-ok); }
    .n-AMARILLO svg { fill: var(--advertencia); }
    .n-NARANJA svg { fill: var(--serio); }
    .n-ROJO svg { fill: var(--critico); }
  `,
})
export class NivelComponent {
  readonly nivel = input.required<NivelSemaforo>();
  readonly tam = input(28);
  readonly conTexto = input(true);
  protected readonly texto = computed(() => ETIQUETAS[this.nivel()]);
}
