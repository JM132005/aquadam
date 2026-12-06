import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MundoSimulado } from '../infrastructure/mock/mundo-simulado';
import { IconoComponent } from '../shared/ui/icono.component';

/**
 * SOLO en modo demo: inyección de fallos del actuador para demostrar en vivo la recuperación (RNF-12, RN-14).
 *  - Actuador caído: la orden no se acepta → la maniobra pasa de inmediato a apertura manual.
 *  - ACK perdido: la compuerta se mueve pero no confirma → el watchdog actúa a los 30 s.
 */
@Component({
  selector: 'aq-control-caos',
  standalone: true,
  imports: [IconoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="caos" data-req="RNF-12 RN-14">
      <button type="button" class="btn" (click)="abierto.set(!abierto())" [attr.aria-expanded]="abierto()">
        <aq-icono nombre="rayo" [tam]="16" />Fallos simulados</button>
      @if (abierto()) {
        <div class="opciones">
          <p>Modo demostración. Fuerza fallos del actuador para probar la apertura manual de respaldo.</p>
          <label><input type="checkbox" [checked]="mundo.caos().actuadorCaido" (change)="cambiar('actuadorCaido', $any($event.target).checked)" />
            Actuador sin respuesta</label>
          <label><input type="checkbox" [checked]="mundo.caos().sinAck" (change)="cambiar('sinAck', $any($event.target).checked)" />
            Confirmaciones (ACK) perdidas</label>
        </div>
      }
    </div>
  `,
  styles: `
    .caos { position:fixed; left:244px; bottom:16px; z-index:35; }
    .opciones { margin-top:6px; background:var(--panel); border:1px solid var(--linea); border-radius:var(--radio); padding:10px 12px; width:280px; font-size:var(--t-sm); }
    .opciones p { color:var(--tinta-2); font-size:var(--t-xs); }
    label { display:flex; gap:8px; align-items:center; padding:3px 0; }
    @media (max-width: 900px) { .caos { left:12px; } }
  `,
})
export class ControlCaosComponent {
  protected readonly mundo = inject(MundoSimulado);
  protected readonly abierto = signal(false);
  protected cambiar(k: 'actuadorCaido' | 'sinAck', v: boolean) {
    this.mundo.caos.update((c) => ({ ...c, [k]: v }));
  }
}
