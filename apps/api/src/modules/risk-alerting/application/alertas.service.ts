import type { AuditTrailPort, ClockPort, EventBusPort, IdGeneratorPort, UnitOfWorkPort } from '../../../shared-kernel/application/ports';
import { exigirPermiso } from '../../../shared-kernel/application/autorizacion';
import { ejecutarAuditado } from '../../../shared-kernel/application/ejecutar-auditado';
import { DomainError } from '../../../shared-kernel/domain/domain-error';
import type { Actor } from '../../../shared-kernel/domain/actor';
import { AlertaEvacuacion, evacuacionConfirmada, type NivelSemaforo } from '../domain/alerta-evacuacion';
import type { ConsultarEstadoEvacuacion, ConsultarZonas, GestionAlertas } from './ports/in';
import type { AlertaRepository, PushNotifierPort, SuscriptoresPort, ZonaRepository } from './ports/out';

export interface AlertasDeps {
  zonas: ZonaRepository;
  alertas: AlertaRepository;
  suscriptores: SuscriptoresPort;
  push: PushNotifierPort;
  uow: UnitOfWorkPort;
  audit: AuditTrailPort;
  bus: EventBusPort;
  clock: ClockPort;
  ids: IdGeneratorPort;
}

/** P4 Emisión y confirmación de alertas de evacuación. @req RF-13 @req RN-10 @req RN-02 */
export class AlertasService implements GestionAlertas, ConsultarEstadoEvacuacion, ConsultarZonas {
  constructor(private readonly d: AlertasDeps) {}

  async evacuacionConfirmadaAguasAbajo(embalseId: string) {
    const zonas = await this.d.zonas.deEmbalse(embalseId);
    const confirmadas = await this.d.alertas.zonasConAlertaConfirmada(zonas.map((z) => z.id));
    return evacuacionConfirmada(zonas, confirmadas);
  }

  zonasDeEmbalse(embalseId: string) {
    return this.d.zonas.deEmbalse(embalseId);
  }

  async emitir(i: { zonaId: string; mensaje: string; nivel: NivelSemaforo }, actor: Actor) {
    exigirPermiso(actor, 'ALERTA_EMITIR');
    const ctx = { actor, accion: 'ALERTA_EMITIR', entidad: 'Zona', entidadId: i.zonaId };
    const alerta = await ejecutarAuditado(this.d, ctx, async () => {
      const zona = await this.d.zonas.porId(i.zonaId);
      if (!zona) throw new DomainError('NO_ENCONTRADO', `Zona ${i.zonaId}`);
      const vigente = await this.d.alertas.activaDeZona(i.zonaId);
      if (vigente) throw new DomainError('ALERTA_ESTADO_INVALIDO', 'Ya hay una alerta activa en la zona', { alertaId: vigente.id });
      const a = AlertaEvacuacion.emitir({ id: this.d.ids.uuid(), ...i, emisor: actor, ahora: this.d.clock.now() });
      await this.d.alertas.guardar(a);
      await this.d.audit.registrar({ ...ctx, entidad: 'AlertaEvacuacion', entidadId: a.id, resultado: 'OK', detalle: { zona: zona.nombre, nivel: i.nivel } });
      return a;
    });

    // El envío push ocurre fuera de la transacción: un proveedor lento no bloquea la base de datos.
    const tokens = await this.d.suscriptores.tokensEnZona(i.zonaId);
    const r = await this.d.push
      .enviar(tokens, `Alerta ${i.nivel}: evacuación`, i.mensaje, { alertaId: alerta.id, zonaId: i.zonaId })
      .catch(() => ({ enviados: tokens.length, entregados: 0 }));
    await this.d.uow.run(async () => {
      const a = (await this.d.alertas.porId(alerta.id))!;
      a.registrarEntrega(r.enviados, r.entregados);
      await this.d.alertas.guardar(a);
    });
    await this.d.bus.publish(alerta.extraerEventos());
    return (await this.d.alertas.porId(alerta.id))!;
  }

  async confirmar(alertaId: string, justificacion: string | null, actor: Actor) {
    exigirPermiso(actor, 'ALERTA_CONFIRMAR');
    const ctx = { actor, accion: 'ALERTA_CONFIRMAR', entidad: 'AlertaEvacuacion', entidadId: alertaId };
    const a = await ejecutarAuditado(this.d, ctx, async () => {
      const a = await this.d.alertas.porId(alertaId);
      if (!a) throw new DomainError('NO_ENCONTRADO', `Alerta ${alertaId}`);
      a.confirmar(justificacion, this.d.clock.now());
      await this.d.alertas.guardar(a);
      await this.d.audit.registrar({ ...ctx, resultado: 'OK', detalle: { tasaEntrega: a.tasaEntrega(), justificacion } });
      return a;
    });
    await this.d.bus.publish(a.extraerEventos());
    return a;
  }

  async cerrar(alertaId: string, actor: Actor) {
    exigirPermiso(actor, 'ALERTA_EMITIR');
    const ctx = { actor, accion: 'ALERTA_CERRAR', entidad: 'AlertaEvacuacion', entidadId: alertaId };
    const a = await ejecutarAuditado(this.d, ctx, async () => {
      const a = await this.d.alertas.porId(alertaId);
      if (!a) throw new DomainError('NO_ENCONTRADO', `Alerta ${alertaId}`);
      a.cerrar(this.d.clock.now());
      await this.d.alertas.guardar(a);
      await this.d.audit.registrar({ ...ctx, resultado: 'OK' });
      return a;
    });
    await this.d.bus.publish(a.extraerEventos());
    return a;
  }

  async listar(actor: Actor, f: { estado?: string }) {
    exigirPermiso(actor, 'ALERTA_VER');
    const [alertas, zonas] = await Promise.all([this.d.alertas.listar(f), this.d.zonas.todas()]);
    const porId = new Map(zonas.map((z) => [z.id, z]));
    return alertas.map((alerta) => ({ alerta, zona: porId.get(alerta.zonaId) }));
  }

  async mapa(actor: Actor) {
    exigirPermiso(actor, 'ALERTA_VER');
    const [zonas, activas, suscritos] = await Promise.all([
      this.d.zonas.todas(),
      this.d.alertas.listar({ estado: 'ACTIVAS' }),
      this.d.alertas.suscritosPorZona(),
    ]);
    return zonas.map((z) => {
      const a = activas.find((x) => x.zonaId === z.id);
      // RNF-02: solo el conteo de suscritos, nunca sus ubicaciones.
      return { ...z, alertaActiva: a ? { id: a.id, estado: a.estado } : null, suscritos: suscritos.get(z.id) ?? 0 };
    });
  }
}
