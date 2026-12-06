import { Body, Controller, Get, HttpCode, Inject, Post, Req, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { LoginSchema, type LoginInput, type SesionDto, type UsuarioActualDto } from '@aquadam/contracts';
import { ActorActual, Publico } from '../../../../platform/security/decorators';
import { ZodPipe } from '../../../../platform/http/zod-body.pipe';
import { env } from '../../../../platform/config/env';
import { DomainError } from '../../../../shared-kernel/domain/domain-error';
import type { Actor } from '../../../../shared-kernel/domain/actor';
import { GESTION_SESION, type GestionSesion, type ResultadoSesion } from '../../application/ports/in';

const COOKIE = 'aq_rt';

/**
 * RF-01. El access token viaja en el cuerpo (el cliente lo guarda en memoria);
 * el refresh token viaja en una cookie httpOnly + Secure + SameSite=Strict, inaccesible para JavaScript (mitiga XSS).
 */
@ApiTags('auth')
@Controller('api/v1/auth')
export class AuthController {
  constructor(@Inject(GESTION_SESION) private readonly sesion: GestionSesion) {}

  @Post('login')
  @Publico()
  @HttpCode(200)
  @Throttle({ default: { limit: 10, ttl: 60_000 } }) // fuerza bruta: 10 intentos/min por IP
  async login(
    @Body(new ZodPipe(LoginSchema)) body: LoginInput,
    @Req() req: Request & { traceId?: string },
    @Res({ passthrough: true }) res: Response,
  ): Promise<SesionDto> {
    const r = await this.sesion.iniciar(body.email, body.password, { ip: req.ip, traceId: req.traceId });
    return this.responder(r, res);
  }

  @Post('refresh')
  @Publico()
  @HttpCode(200)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<SesionDto> {
    const [usuarioId, token] = String(req.cookies?.[COOKIE] ?? '').split('.');
    if (!usuarioId || !token) throw new DomainError('NO_AUTENTICADO', 'Sin refresh');
    return this.responder(await this.sesion.refrescar(usuarioId, token), res);
  }

  @Post('logout')
  @HttpCode(204)
  async logout(@ActorActual() actor: Actor, @Res({ passthrough: true }) res: Response) {
    await this.sesion.cerrar(actor);
    res.clearCookie(COOKIE, { path: '/api/v1/auth' });
  }

  @Get('yo')
  yo(@ActorActual() actor: Actor): Omit<UsuarioActualDto, 'email'> & { email?: string } {
    return { id: actor.id, nombre: actor.nombre, rol: actor.rol as UsuarioActualDto['rol'], permisos: [...actor.permisos] as UsuarioActualDto['permisos'] };
  }

  private responder(r: ResultadoSesion, res: Response): SesionDto {
    res.cookie(COOKIE, `${r.usuario.id}.${r.refreshToken}`, {
      httpOnly: true,
      secure: env().NODE_ENV !== 'development',
      sameSite: 'strict',
      path: '/api/v1/auth',
      expires: r.refreshExpiraEn,
    });
    return {
      accessToken: r.accessToken,
      expiraEn: r.expiraEn.toISOString(),
      usuario: r.usuario as SesionDto['usuario'],
    };
  }
}
