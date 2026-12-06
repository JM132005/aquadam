import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { CrearUsuarioSchema, ESTADOS_USUARIO, ROLES, type CrearUsuarioInput, type EstadoUsuario, type RolCodigo, type UsuarioDto } from '@aquadam/contracts';
import { UsuariosPort } from '../../core/ports';
import { SesionStore } from '../../core/sesion.store';
import { AvisosService } from '../../core/avisos.service';
import { comoErrorApp } from '../../core/errores';
import { PanelComponent } from '../../shared/ui/panel.component';
import { EstadoComponent } from '../../shared/ui/estado.component';
import { DialogoComponent } from '../../shared/ui/dialogo.component';
import { CeldaDirective, TablaComponent, type Columna } from '../../shared/ui/tabla.component';
import { EtiquetaPipe, fechaHora, ETIQUETAS } from '../../shared/formato';
import { aplicarErroresApi, errorDe, validarFormulario } from '../../shared/zod-form';

/** Administración de usuarios (RF-03). Nadie puede cambiar su propio rol o estado (RN-12): la fila propia no se edita. */
@Component({
  selector: 'aq-usuarios',
  standalone: true,
  imports: [ReactiveFormsModule, PanelComponent, EstadoComponent, DialogoComponent, TablaComponent, CeldaDirective, EtiquetaPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <h1>Usuarios</h1>
    <aq-panel titulo="Usuarios del sistema" subtitulo="Roles, estados y accesos" req="RF-02 RF-03 RN-11 RN-12">
      <button acciones class="btn btn-primario" type="button" (click)="nuevo.set(true)">Crear usuario</button>
      <aq-tabla [filas]="usuarios()" [columnas]="columnas" nombreArchivo="usuarios">
        <ng-template aqCelda="estado" let-u><aq-estado [valor]="u.estado" /></ng-template>
        <ng-template aqCelda="acciones" let-u>
          @if (u.id !== sesion.usuario()?.id) { <button class="btn btn-texto" type="button" (click)="editar(u)">Editar</button> }
          @else { <small class="ayuda">Su cuenta</small> }
        </ng-template>
      </aq-tabla>
    </aq-panel>

    <aq-dialogo titulo="Crear usuario" [abierto]="nuevo()" (cerrado)="nuevo.set(false)">
      <form [formGroup]="form" id="f-nuevo" (ngSubmit)="crear()" novalidate>
        <div class="campo"><label for="u-n">Nombre completo</label><input id="u-n" formControlName="nombre" [class.invalido]="err('nombre')" />
          @if (err('nombre'); as e) { <span class="error">{{ e }}</span> }</div>
        <div class="campo"><label for="u-e">Correo</label><input id="u-e" type="email" formControlName="email" [class.invalido]="err('email')" />
          @if (err('email'); as e) { <span class="error">{{ e }}</span> }</div>
        <div class="campo"><label for="u-r">Rol</label>
          <select id="u-r" formControlName="rol">@for (r of roles; track r) { <option [value]="r">{{ r | etiqueta }}</option> }</select></div>
        <div class="campo"><label for="u-p">Contraseña inicial</label><input id="u-p" type="password" formControlName="password" autocomplete="new-password" [class.invalido]="err('password')" />
          @if (err('password'); as e) { <span class="error">{{ e }}</span> } @else { <span class="ayuda">Mínimo 12 caracteres con mayúscula, minúscula y número.</span> }</div>
        @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
      </form>
      <ng-container ngProjectAs="[pie]">
        <button class="btn" type="button" (click)="nuevo.set(false)">Volver</button>
        <button class="btn btn-primario" type="submit" form="f-nuevo">Crear usuario</button>
      </ng-container>
    </aq-dialogo>

    <aq-dialogo [titulo]="'Editar ' + (editando()?.nombre ?? '')" [abierto]="!!editando()" (cerrado)="editando.set(null)">
      @if (editando(); as u) {
        <div class="campo"><label for="e-r">Rol</label>
          <select id="e-r" [value]="rolEd()" (change)="rolEd.set($any($event.target).value)">@for (r of roles; track r) { <option [value]="r">{{ r | etiqueta }}</option> }</select>
          <span class="ayuda">Cambiar el rol cierra las sesiones abiertas del usuario.</span></div>
        <div class="campo"><label for="e-s">Estado</label>
          <select id="e-s" [value]="estadoEd()" (change)="estadoEd.set($any($event.target).value)">@for (s of estados; track s) { <option [value]="s">{{ s | etiqueta }}</option> }</select></div>
        @if (u.intentosFallidos) { <p class="ayuda">Intentos fallidos recientes: {{ u.intentosFallidos }}</p> }
        @if (error()) { <p class="error" role="alert">{{ error() }}</p> }
      }
      <ng-container ngProjectAs="[pie]">
        <button class="btn" type="button" (click)="editando.set(null)">Volver</button>
        <button class="btn btn-primario" type="button" (click)="guardar()">Guardar cambios</button>
      </ng-container>
    </aq-dialogo>
  `,
  styles: `h1 { margin-bottom:12px; } .ayuda { color:var(--tinta-3); font-size:var(--t-xs); } .error { color:var(--critico); font-size:var(--t-sm); }`,
})
export class UsuariosPage {
  private readonly port = inject(UsuariosPort);
  protected readonly sesion = inject(SesionStore);
  private readonly avisos = inject(AvisosService);
  protected readonly roles = ROLES.filter((r) => r !== 'VISITANTE');
  protected readonly estados = ESTADOS_USUARIO;
  protected readonly usuarios = signal<UsuarioDto[]>([]);
  protected readonly nuevo = signal(false);
  protected readonly editando = signal<UsuarioDto | null>(null);
  protected readonly rolEd = signal<RolCodigo>('OPERADOR');
  protected readonly estadoEd = signal<EstadoUsuario>('ACTIVO');
  protected readonly error = signal<string | null>(null);
  protected readonly form = inject(FormBuilder).nonNullable.group({ nombre: [''], email: [''], rol: ['OPERADOR' as RolCodigo], password: [''] });

  protected readonly columnas: Columna<UsuarioDto>[] = [
    { clave: 'nombre', titulo: 'Nombre' },
    { clave: 'email', titulo: 'Correo' },
    { clave: 'rol', titulo: 'Rol', valor: (u) => ETIQUETAS[u.rol] ?? u.rol },
    { clave: 'estado', titulo: 'Estado' },
    { clave: 'ultimoAcceso', titulo: 'Último acceso', valor: (u) => fechaHora(u.ultimoAcceso) },
    { clave: 'acciones', titulo: '', ordenable: false, valor: () => '' },
  ];

  constructor() {
    void this.cargar();
  }

  protected err(c: string) {
    return errorDe(this.form.get(c));
  }

  protected editar(u: UsuarioDto) {
    this.error.set(null);
    this.rolEd.set(u.rol);
    this.estadoEd.set(u.estado);
    this.editando.set(u);
  }

  protected async crear() {
    this.error.set(null);
    const d = validarFormulario<CrearUsuarioInput>(this.form, CrearUsuarioSchema);
    if (!d) return;
    try {
      await this.port.crear(d);
      this.avisos.exito(`Usuario ${d.nombre} creado.`);
      this.nuevo.set(false);
      this.form.reset({ nombre: '', email: '', rol: 'OPERADOR', password: '' });
      await this.cargar();
    } catch (e) {
      const err = comoErrorApp(e);
      this.error.set(err.message);
      aplicarErroresApi(this.form, err.campos);
    }
  }

  protected async guardar() {
    const u = this.editando()!;
    try {
      await this.port.actualizar(u.id, { rol: this.rolEd(), estado: this.estadoEd(), version: u.version });
      this.avisos.exito('Cambios guardados.');
      this.editando.set(null);
      await this.cargar();
    } catch (e) {
      this.error.set(comoErrorApp(e).message);
    }
  }

  private async cargar() {
    try {
      this.usuarios.set((await this.port.listar({ pagina: 1, tamano: 100 })).items);
    } catch (e) {
      this.avisos.error(e);
    }
  }
}
