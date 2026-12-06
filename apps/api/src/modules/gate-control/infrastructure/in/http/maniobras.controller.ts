import { Body, Controller, Get, HttpCode, Inject, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  ConfirmarManualSchema,
  FiltroManiobrasSchema,
  MotivoSchema,
  SolicitarManiobraSchema,
  type ConfirmarManualInput,
  type FiltroManiobras,
  type ManiobraDto,
  type MotivoInput,
  type Pagina,
  type SolicitarManiobraInput,
} from '@aquadam/contracts';
import { ActorActual, RequierePermiso } from '../../../../../platform/security/decorators';
import { ZodPipe } from '../../../../../platform/http/zod-body.pipe';
import type { Actor } from '../../../../../shared-kernel/domain/actor';
import {
  AUTORIZAR_MANIOBRA,
  CERRAR_MANIOBRA,
  CONFIRMAR_APERTURA_MANUAL,
  CONSULTAR_MANIOBRAS,
  EJECUTAR_MANIOBRA,
  SIMULAR_MANIOBRA,
  SOLICITAR_MANIOBRA,
  type AutorizarManiobra,
  type CerrarManiobra,
  type ConfirmarAperturaManual,
  type ConsultarManiobras,
  type EjecutarManiobra,
  type SimularManiobra,
  type SolicitarManiobra,
} from '../../../application/ports/in';
import { presentarAgregado, presentarVista } from './presenter';

/**
 * Adaptador HTTP del proceso crítico (RF-06). No contiene reglas: valida forma (Zod),
 * aplica el control grueso de permisos y delega en los casos de uso.
 */
@ApiTags('maniobras')
@ApiBearerAuth()
@Controller('api/v1/maniobras')
export class ManiobrasController {
  constructor(
    @Inject(SOLICITAR_MANIOBRA) private readonly solicitar: SolicitarManiobra,
    @Inject(SIMULAR_MANIOBRA) private readonly simular: SimularManiobra,
    @Inject(AUTORIZAR_MANIOBRA) private readonly autorizar: AutorizarManiobra,
    @Inject(EJECUTAR_MANIOBRA) private readonly ejecutar: EjecutarManiobra,
    @Inject(CONFIRMAR_APERTURA_MANUAL) private readonly manual: ConfirmarAperturaManual,
    @Inject(CERRAR_MANIOBRA) private readonly cerrar: CerrarManiobra,
    @Inject(CONSULTAR_MANIOBRAS) private readonly consultar: ConsultarManiobras,
  ) {}

  @Get()
  @RequierePermiso('TABLERO_VER')
  async listar(
    @Query(new ZodPipe(FiltroManiobrasSchema)) f: FiltroManiobras,
    @ActorActual() actor: Actor,
  ): Promise<Pagina<ManiobraDto>> {
    const r = await this.consultar.listar(f, actor);
    return { items: r.items.map(presentarVista), total: r.total, pagina: f.pagina, tamano: f.tamano };
  }

  @Get(':id')
  async detalle(@Param('id', ParseUUIDPipe) id: string, @ActorActual() actor: Actor): Promise<ManiobraDto> {
    return presentarVista(await this.consultar.porId(id, actor));
  }

  @Post()
  @RequierePermiso('MANIOBRA_SOLICITAR')
  async crear(@Body(new ZodPipe(SolicitarManiobraSchema)) body: SolicitarManiobraInput, @ActorActual() actor: Actor) {
    return presentarAgregado(await this.solicitar.ejecutar(body, actor), actor);
  }

  @Post(':id/simular')
  @HttpCode(200)
  @RequierePermiso('MANIOBRA_SIMULAR')
  async simularManiobra(@Param('id', ParseUUIDPipe) id: string, @ActorActual() actor: Actor) {
    const r = await this.simular.ejecutar(id, actor);
    return { maniobra: presentarAgregado(r.maniobra, actor), simulacion: r.simulacion };
  }

  @Post(':id/autorizar')
  @HttpCode(200)
  @RequierePermiso('MANIOBRA_AUTORIZAR')
  async autorizarManiobra(@Param('id', ParseUUIDPipe) id: string, @ActorActual() actor: Actor) {
    return presentarAgregado(await this.autorizar.ejecutar(id, actor), actor);
  }

  @Post(':id/ejecutar')
  @HttpCode(202)
  @RequierePermiso('MANIOBRA_EJECUTAR')
  async ejecutarManiobra(@Param('id', ParseUUIDPipe) id: string, @ActorActual() actor: Actor) {
    return presentarAgregado(await this.ejecutar.ejecutar(id, actor), actor);
  }

  @Post(':id/confirmar-manual')
  @HttpCode(200)
  @RequierePermiso('MANIOBRA_CONFIRMAR_MANUAL')
  async confirmarManual(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodPipe(ConfirmarManualSchema)) body: ConfirmarManualInput,
    @ActorActual() actor: Actor,
  ) {
    const m = await this.manual.ejecutar(
      { maniobraId: id, aperturaVerificadaPct: body.aperturaVerificadaPct, observaciones: body.observaciones },
      actor,
    );
    return presentarAgregado(m, actor);
  }

  @Post(':id/rechazar')
  @HttpCode(200)
  @RequierePermiso('MANIOBRA_AUTORIZAR')
  async rechazar(@Param('id', ParseUUIDPipe) id: string, @Body(new ZodPipe(MotivoSchema)) b: MotivoInput, @ActorActual() actor: Actor) {
    return presentarAgregado(await this.cerrar.ejecutar(id, 'RECHAZAR', b.motivo, actor), actor);
  }

  @Post(':id/cancelar')
  @HttpCode(200)
  @RequierePermiso('MANIOBRA_CANCELAR')
  async cancelar(@Param('id', ParseUUIDPipe) id: string, @Body(new ZodPipe(MotivoSchema)) b: MotivoInput, @ActorActual() actor: Actor) {
    return presentarAgregado(await this.cerrar.ejecutar(id, 'CANCELAR', b.motivo, actor), actor);
  }
}
