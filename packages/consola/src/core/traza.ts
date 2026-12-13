import { Directive, Injectable, effect, input, signal } from '@angular/core';

/**
 * Trazabilidad VISIBLE en la interfaz (RF-07, RNF-11).
 *
 *  <section appReq="RF-06 RN-02">…</section>
 *
 *  - Añade `data-req` al elemento: Playwright lo usa para localizar y fotografiar la evidencia de cada requisito.
 *  - Con Alt+Shift+R (o el botón "Ver requisitos" del menú) se activa el modo traza: cada panel muestra
 *    sus IDs de requisito. En la defensa permite ir de la pantalla al requisito en un clic.
 */
@Directive({
  selector: '[appReq]',
  standalone: true,
  host: { '[attr.data-req]': 'appReq()' },
})
export class ReqDirective {
  readonly appReq = input.required<string>();
}

@Injectable({ providedIn: 'root' })
export class TrazaService {
  readonly activo = signal(false);

  constructor() {
    effect(() => document.body.classList.toggle('modo-traza', this.activo()));
    window.addEventListener('keydown', (e) => {
      if (e.altKey && e.shiftKey && e.code === 'KeyR') {
        e.preventDefault();
        this.alternar();
      }
    });
  }

  alternar(): void {
    this.activo.update((v) => !v);
  }
}
