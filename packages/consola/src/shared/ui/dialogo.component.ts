import { ChangeDetectionStrategy, Component, ElementRef, effect, input, output, viewChild } from '@angular/core';
import { IconoComponent } from './icono.component';

/**
 * Diálogo modal nativo (<dialog>): foco atrapado, Esc para cerrar y fondo inerte sin librerías.
 * Se usa para confirmaciones con consecuencia (ejecutar una maniobra, emitir una alerta).
 */
@Component({
  selector: 'aq-dialogo',
  standalone: true,
  imports: [IconoComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #d (close)="cerrado.emit()" (cancel)="cerrado.emit()" [attr.aria-labelledby]="'t-' + id">
      <header>
        <h2 [id]="'t-' + id">{{ titulo() }}</h2>
        <button class="btn btn-texto" type="button" (click)="cerrado.emit()" aria-label="Cerrar"><aq-icono nombre="cerrar" /></button>
      </header>
      <div class="cuerpo"><ng-content /></div>
      <footer><ng-content select="[pie]" /></footer>
    </dialog>
  `,
  styles: `
    dialog { border:1px solid var(--linea); border-radius:var(--radio); background:var(--panel); color:var(--tinta); padding:0; width:min(560px, 94vw); }
    dialog::backdrop { background: rgb(20 28 30 / 0.45); }
    header { display:flex; justify-content:space-between; align-items:center; padding:12px 16px; border-bottom:1px solid var(--linea-suave); }
    .cuerpo { padding:16px; }
    footer { display:flex; justify-content:flex-end; gap:var(--esp-2); padding:12px 16px; border-top:1px solid var(--linea-suave); }
    /* Teléfono (ADR-09 paso 5): diálogo a pantalla completa bajo 600 px */
    @media (max-width: 600px) {
      dialog { width:100vw; max-width:100vw; height:100dvh; max-height:100dvh; margin:0; border:0; border-radius:0; display:flex; flex-direction:column; }
      dialog:not([open]) { display:none; }
      .cuerpo { flex:1; overflow:auto; }
      footer { flex-wrap:wrap; }
    }
  `,
})
export class DialogoComponent {
  protected readonly id = Math.random().toString(36).slice(2, 8);
  readonly titulo = input.required<string>();
  readonly abierto = input(false);
  readonly cerrado = output<void>();
  private readonly d = viewChild.required<ElementRef<HTMLDialogElement>>('d');

  constructor() {
    effect(() => {
      const el = this.d().nativeElement;
      if (this.abierto() && !el.open) el.showModal();
      if (!this.abierto() && el.open) el.close();
    });
  }
}
