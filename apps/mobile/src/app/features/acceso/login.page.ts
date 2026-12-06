import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { IonBackButton, IonButtons, IonContent, IonHeader, IonTitle, IonToolbar } from '@ionic/angular/standalone';
import { LoginSchema } from '@aquadam/contracts';
import { SesionStore } from '../../core/sesion.store';
import { comoErrorApp } from '../../core/errores';
import { EtiquetaPipe } from '../../shared/formato';
import { environment } from '../../../environments/environment';

/**
 * Acceso (RF-01, RN-11). Mensaje único para credenciales inválidas: no revela si el correo existe.
 * En modo demostración ofrece los usuarios ficticios para rellenar el formulario.
 */
@Component({
  selector: 'aqm-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, EtiquetaPipe, IonHeader, IonToolbar, IonTitle, IonButtons, IonBackButton, IonContent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ion-header>
      <ion-toolbar>
        <ion-buttons slot="start"><ion-back-button defaultHref="/" text="" /></ion-buttons>
        <ion-title>Acceso</ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content>
      <div class="contenido" data-req="RF-01 RN-11">
        <h1>Iniciar sesión</h1>
        <p class="sub">Para ciudadanos registrados y personal de campo de AquaDam.</p>
        @if (motivo === 'expirada') { <p class="aviso" role="status">Su sesión expiró. Inicie sesión de nuevo.</p> }
        <form [formGroup]="form" (ngSubmit)="entrar()" novalidate>
          <div class="campo">
            <label for="email">Correo</label>
            <input id="email" type="email" inputmode="email" formControlName="email" autocomplete="username" [class.invalido]="errores().email" />
            @if (errores().email; as e) { <span class="error">{{ e }}</span> }
          </div>
          <div class="campo">
            <label for="password">Contraseña</label>
            <input id="password" type="password" formControlName="password" autocomplete="current-password" [class.invalido]="errores().password" />
            @if (errores().password; as e) { <span class="error">{{ e }}</span> }
          </div>
          @if (error()) { <p class="aviso-error" role="alert">{{ error() }}</p> }
          <button class="btn btn-primario ancho" type="submit" [disabled]="enviando()">{{ enviando() ? 'Verificando…' : 'Iniciar sesión' }}</button>
        </form>
        <a routerLink="/" class="btn btn-texto ancho volver">Ver el estado de los embalses sin iniciar sesión</a>

        @if (demo; as d) {
          <aside class="demo" aria-label="Usuarios de demostración">
            <h2>Modo demostración</h2>
            <p>Datos ficticios. Contraseña de todos: <code>{{ d.clave }}</code></p>
            <ul>
              @for (u of d.usuarios; track u.email) {
                <li>
                  <button type="button" class="btn ancho" (click)="rellenar(u.email)">
                    <span>{{ u.nombre }}</span><small>{{ u.rol | etiqueta }}</small>
                  </button>
                </li>
              }
            </ul>
          </aside>
        }
      </div>
    </ion-content>
  `,
  styles: `
    h1 { margin-top: 8px; }
    .sub { color:var(--tinta-2); margin:6px 0 18px; }
    .aviso { background:var(--accion-suave); padding:10px 12px; border-radius:var(--radio); }
    .aviso-error { margin-bottom: 14px; }
    .volver { margin-top: 12px; }
    .demo { margin-top:24px; background:var(--panel); border:1px dashed var(--linea); border-radius:var(--radio); padding:16px; }
    .demo p { color:var(--tinta-2); font-size:var(--t-sm); }
    .demo ul { list-style:none; padding:0; margin:0; display:grid; gap:8px; }
    .demo .btn { justify-content:space-between; }
    .demo small { color:var(--tinta-3); }
  `,
})
export class LoginPage {
  private readonly sesion = inject(SesionStore);
  private readonly router = inject(Router);
  protected readonly motivo = inject(ActivatedRoute).snapshot.queryParamMap.get('motivo');
  protected readonly demo = environment.demo;
  protected readonly enviando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly errores = signal<{ email?: string; password?: string }>({});
  protected readonly form = inject(FormBuilder).nonNullable.group({ email: [''], password: [''] });

  protected rellenar(email: string) {
    this.form.setValue({ email, password: this.demo?.clave ?? '' });
    this.errores.set({});
  }

  protected async entrar() {
    this.error.set(null);
    const r = LoginSchema.safeParse(this.form.getRawValue());
    if (!r.success) {
      const campos = new Set(r.error.issues.map((i) => String(i.path[0])));
      this.errores.set({
        email: campos.has('email') ? 'Escriba un correo válido.' : undefined,
        password: campos.has('password') ? 'Escriba su contraseña.' : undefined,
      });
      return;
    }
    this.errores.set({});
    this.enviando.set(true);
    try {
      await this.sesion.iniciar(r.data.email, r.data.password);
      // M0: aún no hay pantallas por rol (ciudadano en M1–M2, operador en M3); se vuelve al inicio con la sesión activa.
      await this.router.navigateByUrl('/');
    } catch (e) {
      this.error.set(comoErrorApp(e).message);
    } finally {
      this.enviando.set(false);
    }
  }
}
