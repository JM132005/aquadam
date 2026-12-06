import * as argon2 from 'argon2';
import { createHash, randomBytes } from 'node:crypto';
import type { JwtService } from '@nestjs/jwt';
import type { Prisma } from '@prisma/client';
import { DomainError } from '../../../../shared-kernel/domain/domain-error';
import type { PrismaService } from '../../../../platform/persistence/prisma.service';
import { Usuario, type RolCodigo } from '../../domain/usuario';
import type { PasswordHasher, RolesRepository, SecretosPort, TokenEmisor, UsuarioRepository } from '../../application/ports/out';

/** 14.6: contraseñas con Argon2id (memoria 64 MiB, 3 iteraciones). Nunca en texto plano. */
export class Argon2Hasher implements PasswordHasher {
  hash(plano: string) {
    return argon2.hash(plano, { type: argon2.argon2id, memoryCost: 65536, timeCost: 3, parallelism: 4 });
  }
  async verificar(hash: string, plano: string) {
    try {
      return await argon2.verify(hash, plano);
    } catch {
      return false;
    }
  }
}

export class JwtTokenEmisor implements TokenEmisor {
  constructor(private readonly jwt: JwtService, private readonly ttlSeg: number) {}
  async emitirAcceso(p: { sub: string; nombre: string; rol: string; permisos: string[]; tv: number }) {
    const token = await this.jwt.signAsync(p);
    return { token, expiraEn: new Date(Date.now() + this.ttlSeg * 1000) };
  }
}

export class CryptoSecretos implements SecretosPort {
  aleatorio() {
    return randomBytes(32).toString('base64url');
  }
  hash(v: string) {
    return createHash('sha256').update(v).digest('hex');
  }
}

export class PrismaRolesRepository implements RolesRepository {
  constructor(private readonly prisma: PrismaService) {}
  async permisosDe(rol: RolCodigo) {
    const r = await this.prisma.db().rol.findUnique({ where: { codigo: rol }, select: { permisos: true } });
    return (r?.permisos as string[] | undefined) ?? [];
  }
}

type Fila = Prisma.UsuarioGetPayload<{ include: { rol: true } }>;

const aDominio = (f: Fila) =>
  Usuario.reconstituir({
    id: f.id,
    nombre: f.nombre,
    email: f.email,
    passwordHash: f.passwordHash,
    rol: f.rol.codigo,
    estado: f.estado,
    intentosFallidos: f.intentosFallidos,
    bloqueadoHasta: f.bloqueadoHasta,
    ultimoAcceso: f.ultimoAcceso,
    refreshTokenHash: f.refreshTokenHash,
    refreshExpiraEn: f.refreshExpiraEn,
    tokenVersion: f.tokenVersion,
    creadoEn: f.creadoEn,
    version: f.version,
  });

export class PrismaUsuarioRepository implements UsuarioRepository {
  constructor(private readonly prisma: PrismaService) {}

  async porId(id: string) {
    const f = await this.prisma.db().usuario.findUnique({ where: { id }, include: { rol: true } });
    return f ? aDominio(f) : null;
  }

  async porEmail(email: string) {
    const f = await this.prisma.db().usuario.findUnique({ where: { email: email.toLowerCase() }, include: { rol: true } });
    return f ? aDominio(f) : null;
  }

  async guardar(u: Usuario) {
    const s = u.snapshot();
    const db = this.prisma.db();
    const rol = await db.rol.findUniqueOrThrow({ where: { codigo: s.rol }, select: { id: true } });
    const datos = {
      nombre: s.nombre,
      rolId: rol.id,
      estado: s.estado,
      intentosFallidos: s.intentosFallidos,
      bloqueadoHasta: s.bloqueadoHasta,
      ultimoAcceso: s.ultimoAcceso,
      refreshTokenHash: s.refreshTokenHash,
      refreshExpiraEn: s.refreshExpiraEn,
      tokenVersion: s.tokenVersion,
    };
    const existe = await db.usuario.findUnique({ where: { id: s.id }, select: { id: true } });
    if (!existe) {
      await db.usuario.create({ data: { id: s.id, email: s.email, passwordHash: s.passwordHash, creadoEn: s.creadoEn, ...datos } });
      return;
    }
    const r = await db.usuario.updateMany({ where: { id: s.id, version: u.version }, data: { ...datos, version: { increment: 1 } } });
    if (r.count === 0) throw new DomainError('CONFLICTO_CONCURRENCIA', `Usuario ${s.id}`);
    u.versionPersistida();
  }

  async listar(f: { texto?: string; rol?: RolCodigo; estado?: string; pagina: number; tamano: number }) {
    const where: Prisma.UsuarioWhereInput = {
      ...(f.texto
        ? { OR: [{ nombre: { contains: f.texto, mode: 'insensitive' } }, { email: { contains: f.texto, mode: 'insensitive' } }] }
        : {}),
      ...(f.rol ? { rol: { codigo: f.rol } } : {}),
      ...(f.estado ? { estado: f.estado as Fila['estado'] } : {}),
    };
    const [total, filas] = await Promise.all([
      this.prisma.db().usuario.count({ where }),
      this.prisma.db().usuario.findMany({
        where,
        include: { rol: true },
        orderBy: { nombre: 'asc' },
        skip: (f.pagina - 1) * f.tamano,
        take: f.tamano,
      }),
    ]);
    return { total, items: filas.map(aDominio) };
  }
}
