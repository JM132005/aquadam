import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * Contenedor estándar de la consola. `req` enlaza el panel con sus requisitos (modo traza y e2e).
 * `alarma` pinta solo el borde izquierdo: el panel entero nunca se colorea.
 */
@Component({
  selector: 'aq-panel',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[attr.data-req]': 'req()', '[class.con-alarma]': '!!alarma()', '[attr.data-alarma]': 'alarma()' },
  template: `
    <header>
      <div class="titulos">
        <h2>{{ titulo() }}</h2>
        @if (subtitulo()) { <p class="sub">{{ subtitulo() }}</p> }
      </div>
      <div class="acciones"><ng-content select="[acciones]" /></div>
    </header>
    <div class="cuerpo" [class.sin-relleno]="sinRelleno()"><ng-content /></div>
  `,
  styles: `
    :host { display:flex; flex-direction:column; background:var(--panel); border:1px solid var(--linea); border-radius:var(--radio); min-width:0; }
    :host(.con-alarma) { border-left-width:4px; }
    :host([data-alarma='advertencia']) { border-left-color: var(--advertencia); }
    :host([data-alarma='serio']) { border-left-color: var(--serio); }
    :host([data-alarma='critico']) { border-left-color: var(--critico); }
    header { display:flex; align-items:flex-start; justify-content:space-between; gap:var(--esp-3); padding:10px 14px 8px; border-bottom:1px solid var(--linea-suave); }
    .sub { margin:2px 0 0; color:var(--tinta-3); font-size:var(--t-xs); }
    .acciones { display:flex; gap:var(--esp-2); align-items:center; flex-wrap:wrap; }
    .cuerpo { padding:12px 14px 14px; flex:1; min-height:0; }
    .cuerpo.sin-relleno { padding:0; }
    /* Teléfono (ADR-09 paso 5): diseño para menos de 600 px */
    @media (max-width: 600px) { header { flex-wrap:wrap; } .titulos { min-width:0; } }
  `,
})
export class PanelComponent {
  readonly titulo = input.required<string>();
  readonly subtitulo = input<string>('');
  readonly req = input<string>('');
  readonly alarma = input<'advertencia' | 'serio' | 'critico' | null>(null);
  readonly sinRelleno = input(false);
}
