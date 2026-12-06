import type { Usuario, RolCodigo } from '../../domain/usuario';

export interface UsuarioRepository {
  porId(id: string): Promise<Usuario | null>;
  porEmail(email: string): Promise<Usuario | null>;
  guardar(u: Usuario): Promise<void>;
  listar(f: { texto?: string; rol?: RolCodigo; estado?: string; pagina: number; tamano: number }): Promise<{ items: Usuario[]; total: number }>;
}

export interface RolesRepository {
  permisosDe(rol: RolCodigo): Promise<string[]>;
}

/** Hash de contraseñas (adaptador: Argon2id). */
export interface PasswordHasher {
  hash(plano: string): Promise<string>;
  verificar(hash: string, plano: string): Promise<boolean>;
}

/** Emisión de tokens de acceso (adaptador: JWT HS256). */
export interface TokenEmisor {
  emitirAcceso(p: { sub: string; nombre: string; rol: string; permisos: string[]; tv: number }): Promise<{ token: string; expiraEn: Date }>;
}

/** Secretos aleatorios para refresh tokens y su hash para almacenarlos. */
export interface SecretosPort {
  aleatorio(): string;
  hash(valor: string): string;
}

export const USUARIO_REPOSITORY = Symbol('UsuarioRepository');
export const ROLES_REPOSITORY = Symbol('RolesRepository');
export const PASSWORD_HASHER = Symbol('PasswordHasher');
export const TOKEN_EMISOR = Symbol('TokenEmisor');
export const SECRETOS = Symbol('SecretosPort');
