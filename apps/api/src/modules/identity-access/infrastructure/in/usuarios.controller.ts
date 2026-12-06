import { Body, Controller, Get, Inject, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import {
  ActualizarUsuarioSchema,
  CrearUsuarioSchema,
  ROLES,
  type ActualizarUsuarioInput,
  type CrearUsuarioInput,
  type Pagina,
  type UsuarioDto,
} from '@aquadam/contracts';
import { ActorActual, RequierePermiso } from '../../../../platform/security/decorators';
import { ZodPipe } from '../../../../platform/http/zod-body.pipe';
import type { Actor } from '../../../../shared-kernel/domain/actor';
import type { Usuario } from '../../domain/usuario';
import { GESTION_USUARIOS, type GestionUsuarios } from '../../application/ports/in';

const FiltroSchema = z.object({
  texto: z.string().max(80).optional(),
  rol: z.enum(ROLES).optional(),
  estado: z.string().optional(),
  pagina: z.coerce.number().int().min(1).default(1),
  tamano: z.coerce.number().int().min(1).max(100).default(20),
});

/** Nunca expone passwordHash ni refreshTokenHash (RNF-02). */
const aDto = (u: Usuario): UsuarioDto => {
  const s = u.snapshot();
  return {
    id: s.id, nombre: s.nombre, email: s.email, rol: s.rol, estado: s.estado,
    ultimoAcceso: s.ultimoAcceso?.toISOString() ?? null, intentosFallidos: s.intentosFallidos,
    version: u.version, creadoEn: s.creadoEn.toISOString(),
  };
};

@ApiTags('usuarios')
@ApiBearerAuth()
@Controller('api/v1/usuarios')
@RequierePermiso('USUARIOS_GESTIONAR')
export class UsuariosController {
  constructor(@Inject(GESTION_USUARIOS) private readonly usuarios: GestionUsuarios) {}

  @Get()
  async listar(@Query(new ZodPipe(FiltroSchema)) f: z.infer<typeof FiltroSchema>, @ActorActual() actor: Actor): Promise<Pagina<UsuarioDto>> {
    const r = await this.usuarios.listar(f, actor);
    return { items: r.items.map(aDto), total: r.total, pagina: f.pagina, tamano: f.tamano };
  }

  @Post()
  async crear(@Body(new ZodPipe(CrearUsuarioSchema)) b: CrearUsuarioInput, @ActorActual() actor: Actor) {
    return aDto(await this.usuarios.crear(b, actor));
  }

  @Patch(':id')
  async actualizar(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodPipe(ActualizarUsuarioSchema)) b: ActualizarUsuarioInput,
    @ActorActual() actor: Actor,
  ) {
    return aDto(await this.usuarios.actualizar(id, b, actor));
  }
}
