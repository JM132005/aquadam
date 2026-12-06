import { Injectable, effect, signal } from '@angular/core';

/**
 * Turno de día / turno de noche. Las salas de control trabajan 24 h:
 * el tema noche reduce el brillo sin cambiar el significado de los colores de alarma.
 * Preferencia por usuario en localStorage (conveniencia, no dato crítico; protegido con try/catch).
 */
@Injectable({ providedIn: 'root' })
export class TemaService {
  readonly tema = signal<'dia' | 'noche'>(this.leer());

  constructor() {
    effect(() => {
      document.documentElement.dataset['theme'] = this.tema();
      try {
        localStorage.setItem('aq.tema', this.tema());
      } catch {
        /* almacenamiento no disponible: se ignora */
      }
    });
  }

  alternar(): void {
    this.tema.update((t) => (t === 'dia' ? 'noche' : 'dia'));
  }

  private leer(): 'dia' | 'noche' {
    try {
      const v = localStorage.getItem('aq.tema');
      if (v === 'dia' || v === 'noche') return v;
    } catch {
      /* sin almacenamiento */
    }
    return matchMedia('(prefers-color-scheme: dark)').matches ? 'noche' : 'dia';
  }
}
