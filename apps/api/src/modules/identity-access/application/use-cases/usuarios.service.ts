import type { AuditTrailPort, ClockPort, IdGeneratorPort, UnitOfWorkPort } from '../../../../shared-kernel/application/ports';
import { exigirPermiso } from '../../../../shared-kernel/application/autorizacion';
import { ejecutarAuditado } from '../../../../shared-kernel/application/ejecutar-auditado';
import { DomainError } from '../../../../shared-kernel/domain/domain-error';
import type { Actor } from '../../../../shared-kernel/domain/actor';
import { Usuario, type EstadoUsuario, type RolCodigo } from '../../domain/usuario';
import type { GestionUsuarios } from '../ports/in';
import type { PasswordHasher, UsuarioRepository } from '../ports/out';

export interface UsuariosDeps {
  usuarios: UsuarioRepository;
  hasher: PasswordHasher;
  uow: UnitOfWorkPort;
  audit: AuditTrailPort;
  clock: ClockPort;
  ids: IdGeneratorPort;
}

/** Administración de usuarios (RF-03). Solo ADMIN (USUARIOS_GESTIONAR). @req RF-03 @req RN-12 */
export class UsuariosService implements GestionUsuarios {
  constructor(private readonly d: UsuariosDeps) {}

  async crear(i: { nombre: string; email: string; rol: RolCodigo; password: string }, actor: Actor) {
    exigirPermiso(actor, 'USUARIOS_GESTIONAR');
    const ctx = { actor, accion: 'USUARIO_CREAR', entidad: 'Usuario', entidadId: null };
    const passwordHash = await this.d.hasher.hash(i.password);
    return ejecutarAuditado(this.d, ctx, async () => {
      if (await this.d.usuarios.porEmail(i.email)) throw new DomainError('EMAIL_YA_REGISTRADO', 'Email duplicado');
      const u = Usuario.crear({ id: this.d.ids.uuid(), nombre: i.nombre, email: i.email, rol: i.rol, passwordHash, ahora: this.d.clock.now() });
      await this.d.usuarios.guardar(u);
      await this.d.audit.registrar({ ...ctx, entidadId: u.id, resultado: 'OK', detalle: { email: i.email, rol: i.rol } });
      return u;
    });
  }

  async actualizar(id: string, i: { nombre?: string; rol?: RolCodigo; estado?: EstadoUsuario; version: number }, actor: Actor) {
    exigirPermiso(actor, 'USUARIOS_GESTIONAR');
    const ctx = { actor, accion: 'USUARIO_ACTUALIZAR', entidad: 'Usuario', entidadId: id };
    return ejecutarAuditado(this.d, ctx, async () => {
      const u = await this.d.usuarios.porId(id);
      if (!u) throw new DomainError('NO_ENCONTRADO', `Usuario ${id}`);
      if (u.version !== i.version) throw new DomainError('CONFLICTO_CONCURRENCIA', 'Versión desactualizada');
      const antes = { rol: u.rol, estado: u.estado, nombre: u.nombre };
      if (i.nombre && i.nombre !== u.nombre) u.renombrar(i.nombre);
      if (i.rol && i.rol !== u.rol) u.cambiarRol(i.rol, actor);
      if (i.estado && i.estado !== u.estado) u.cambiarEstado(i.estado, actor);
      await this.d.usuarios.guardar(u);
      await this.d.audit.registrar({
        ...ctx,
        resultado: 'OK',
        detalle: { antes, despues: { rol: u.rol, estado: u.estado, nombre: u.nombre } },
      });
      return u;
    });
  }

  async listar(f: { texto?: string; rol?: RolCodigo; estado?: string; pagina: number; tamano: number }, actor: Actor) {
    exigirPermiso(actor, 'USUARIOS_GESTIONAR');
    return this.d.usuarios.listar(f);
  }
}
