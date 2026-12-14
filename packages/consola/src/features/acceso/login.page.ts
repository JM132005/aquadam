import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { LoginSchema, type LoginInput } from '@aquadam/contracts';
import { SesionStore } from '../../core/sesion.store';
import { comoErrorApp } from '../../core/errores';
import { ReqDirective } from '../../core/traza';
import { errorDe, validarFormulario } from '../../shared/zod-form';
import { CONFIG_CONSOLA, DATOS_DEMO_ACCESO } from '../../core/config';
import { guardarServidor, normalizarServidor, probarServidor, servidorFijo, servidorGuardado, type ResultadoPrueba } from '../../core/servidor';
import { EtiquetaPipe } from '../../shared/formato';

/** Inicio de sesión (RF-01). Mensaje único para credenciales inválidas: no revela si el correo existe. */
@Component({
  selector: 'aq-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, ReqDirective, EtiquetaPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="fondo">
      <section class="tarjeta" appReq="RF-01 RN-11">
        <h1>Consola de operación</h1>
        <p class="sub">Acceso para personal autorizado de AquaDam Control.</p>
        @if (motivo === 'expirada') { <p class="aviso" role="status">Su sesión expiró. Inicie sesión de nuevo.</p> }
        <form [formGroup]="form" (ngSubmit)="entrar()" novalidate>
          <div class="campo">
            <label for="email">Correo institucional</label>
            <input id="email" type="email" formControlName="email" autocomplete="username" [class.invalido]="err('email')" />
            @if (err('email'); as e) { <span class="error">{{ e }}</span> }
          </div>
          <div class="campo">
            <label for="password">Contraseña</label>
            <input id="password" type="password" formControlName="password" autocomplete="current-password" [class.invalido]="err('password')" />
            @if (err('password'); as e) { <span class="error">{{ e }}</span> }
          </div>
          @if (error()) { <p class="error-general" role="alert">{{ error() }}</p> }
          <button class="btn btn-primario ancho" type="submit" [disabled]="enviando()">{{ enviando() ? 'Verificando…' : 'Iniciar sesión' }}</button>
        </form>
        <a routerLink="/" class="volver">Ver el estado público de los embalses</a>
        @if (!esMock && !servidorFijado) {
          <details class="servidor" appReq="RNF-10" [open]="servidorAbierto()">
            <summary>Servidor: <code>{{ servidorActual }}</code></summary>
            <p class="ayuda">Dirección del servidor de AquaDam (por ejemplo la de un túnel de pruebas o la de AWS). Déjela vacía para usar la predeterminada.</p>
            <label for="servidor">Dirección del servidor</label>
            <input id="servidor" type="url" inputmode="url" placeholder="https://servidor.ejemplo.com" autocomplete="off" [value]="servidorEditado()" (input)="servidorEditado.set($any($event.target).value)" />
            @if (servidorInvalido()) { <span class="error">Escriba una dirección http:// o https:// válida, sin usuario ni clave.</span> }
            <div class="acciones">
              <button class="btn" type="button" [disabled]="probando()" (click)="probarConexion()" data-testid="probar-conexion">{{ probando() ? 'Probando…' : 'Probar conexión' }}</button>
              <button class="btn" type="button" (click)="guardarServidor()">Guardar y recargar</button>
              @if (servidorGuardadoPrevio) { <button class="btn btn-texto" type="button" (click)="restablecerServidor()">Usar la predeterminada</button> }
            </div>
            @if (prueba(); as p) { <p class="prueba" [class.mala]="p.estado !== 'CONECTADO' && p.estado !== 'DEGRADADO'" role="status" data-testid="resultado-prueba" [attr.data-estado]="p.estado">{{ p.mensaje }}</p> }
          </details>
        }
      </section>

      @if (esMock) {
        <aside class="demo" aria-label="Usuarios de demostración">
          <h2>Modo demostración</h2>
          <p>Datos ficticios. Contraseña de todos los usuarios: <code>{{ clave }}</code></p>
          <ul>
            @for (u of usuarios; track u.email) {
              <li><button type="button" class="btn btn-texto" (click)="rellenar(u.email)">{{ u.nombre }}</button><small>{{ u.rol | etiqueta }}</small></li>
            }
          </ul>
        </aside>
      }
    </div>
  `,
  styles: `
    .fondo { min-height:100vh; display:flex; flex-wrap:wrap; align-items:center; justify-content:center; gap:24px; padding:24px;
      background: linear-gradient(var(--planta), var(--planta)), var(--planta); }
    .tarjeta { width:min(400px, 100%); background:var(--panel); border:1px solid var(--linea); border-radius:var(--radio); padding:28px; }
    .sub { color:var(--tinta-2); margin:6px 0 18px; }
    .aviso { background:var(--accion-suave); padding:8px 10px; border-radius:var(--radio); font-size:var(--t-sm); }
    .error-general { color:var(--critico); font-size:var(--t-sm); }
    .ancho { width:100%; justify-content:center; }
    .servidor { margin-top:18px; font-size:var(--t-sm); border-top:1px solid var(--linea-suave); padding-top:12px; }
    .servidor summary { cursor:pointer; color:var(--tinta-2); overflow-wrap:anywhere; }
    .servidor .ayuda { color:var(--tinta-3); }
    .servidor input { width:100%; }
    .servidor .prueba { margin-top:10px; padding:8px 10px; border:1px solid var(--linea); border-radius:var(--radio); }
    .servidor .prueba.mala { border-color:var(--critico); }
    .servidor .acciones { display:flex; gap:8px; flex-wrap:wrap; margin-top:10px; }
    .volver { display:block; margin-top:16px; font-size:var(--t-sm); }
    .demo { width:min(320px, 100%); font-size:var(--t-sm); background:var(--panel); border:1px dashed var(--linea); border-radius:var(--radio); padding:16px; }
    .demo p { color:var(--tinta-2); }
    .demo ul { list-style:none; padding:0; margin:0; }
    .demo li { display:flex; justify-content:space-between; align-items:center; }
    .demo small { color:var(--tinta-3); }
  `,
})
export class LoginPage {
  private readonly sesion = inject(SesionStore);
  private readonly router = inject(Router);
  private readonly ruta = inject(ActivatedRoute);
  protected readonly motivo = this.ruta.snapshot.queryParamMap.get('motivo');
  // Solo en modo demostración existe este dato (lo provee proveerConsola con adaptadores 'mock').
  private readonly demo = inject(DATOS_DEMO_ACCESO, { optional: true });
  protected readonly servidorFijado = servidorFijo();
  protected readonly esMock = this.demo !== null;
  protected readonly usuarios = this.demo?.usuarios ?? [];
  protected readonly clave = this.demo?.clave ?? '';
  // Servidor configurable (RNF-10): en modo API real se puede apuntar a un túnel de pruebas o a AWS sin recompilar.
  private readonly config = inject(CONFIG_CONSOLA);
  protected readonly servidorGuardadoPrevio = servidorGuardado();
  protected readonly servidorActual = this.config.apiUrl.replace(/\/api\/v1$/, '') || 'misma dirección que esta página';
  protected readonly servidorEditado = signal(this.servidorGuardadoPrevio);
  protected readonly servidorInvalido = signal(false);
  protected readonly probando = signal(false);
  protected readonly prueba = signal<ResultadoPrueba | null>(null);
  protected readonly servidorAbierto = signal(!!this.motivo || !!this.servidorGuardadoPrevio);
  protected readonly enviando = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly form = inject(FormBuilder).nonNullable.group({ email: [''], password: [''] });

  protected err(c: string) {
    return errorDe(this.form.get(c));
  }

  /** Prueba la dirección escrita (o, si está vacía, la que usa la app ahora) sin guardarla. */
  protected async probarConexion() {
    this.probando.set(true);
    this.prueba.set(null);
    const texto = this.servidorEditado().trim();
    this.prueba.set(await probarServidor(texto || (this.config.apiUrl.startsWith('http') ? this.servidorActual : location.origin)));
    this.probando.set(false);
  }

  protected guardarServidor() {
    const texto = this.servidorEditado().trim();
    if (texto && !normalizarServidor(texto)) {
      this.servidorInvalido.set(true);
      return;
    }
    this.servidorInvalido.set(false);
    guardarServidor(texto);
    location.reload(); // el servidor se elige al arrancar la app
  }

  protected restablecerServidor() {
    guardarServidor('');
    location.reload();
  }

  protected rellenar(email: string) {
    this.form.setValue({ email, password: this.clave });
  }

  protected async entrar() {
    this.error.set(null);
    const datos = validarFormulario<LoginInput>(this.form, LoginSchema);
    if (!datos) return;
    this.enviando.set(true);
    try {
      await this.sesion.iniciar(datos.email, datos.password);
      const volver = this.ruta.snapshot.queryParamMap.get('volver');
      await this.router.navigateByUrl(volver?.startsWith('/consola') ? volver : '/consola');
    } catch (e) {
      this.error.set(comoErrorApp(e).message);
    } finally {
      this.enviando.set(false);
    }
  }
}
