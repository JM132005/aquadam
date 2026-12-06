import type { Actor } from '../../../../shared-kernel/domain/actor';
import type { Usuario, RolCodigo, EstadoUsuario } from '../../domain/usuario';

export interface ResultadoSesion {
  accessToken: string;
  expiraEn: Date;
  refreshToken: string;
  refreshExpiraEn: Date;
  usuario: { id: string; nombre: string; email: string; rol: RolCodigo; permisos: string[] };
}

export interface GestionSesion {
  iniciar(email: string, password: string, ctx: { ip?: string; traceId?: string }): Promise<ResultadoSesion>;
  refrescar(usuarioId: string, refreshToken: string): Promise<ResultadoSesion>;
  cerrar(actor: Actor): Promise<void>;
}

export interface GestionUsuarios {
  crear(i: { nombre: string; email: string; rol: RolCodigo; password: string }, actor: Actor): Promise<Usuario>;
  actualizar(id: string, i: { nombre?: string; rol?: RolCodigo; estado?: EstadoUsuario; version: number }, actor: Actor): Promise<Usuario>;
  listar(f: { texto?: string; rol?: RolCodigo; estado?: string; pagina: number; tamano: number }, actor: Actor): Promise<{ items: Usuario[]; total: number }>;
}

export const GESTION_SESION = Symbol('GestionSesion');
export const GESTION_USUARIOS = Symbol('GestionUsuarios');
