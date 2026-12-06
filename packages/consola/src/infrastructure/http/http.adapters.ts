/**
 * Adaptadores HTTP: implementan los puertos contra la API real.
 * Única capa que conoce HttpClient, rutas y formato de query string.
 */
import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom, type Observable } from 'rxjs';
import type {
  AlertaDto,
  AuditEntryDto,
  CompuertaDto,
  ConfirmarManualInput,
  CrearUsuarioInput,
  ActualizarUsuarioInput,
  EmitirAlertaInput,
  EstadoEmbalseDto,
  EstadoSensor,
  IndicadoresDto,
  ManiobraDto,
  Pagina,
  SemaforoPublicoDto,
  SensorDto,
  SerieDto,
  SesionDto,
  SimulacionDto,
  SolicitarManiobraInput,
  UsuarioDto,
  VerificacionCadenaDto,
  ZonaRiesgoDto,
  FiltroAuditoria,
  RolCodigo,
} from '@aquadam/contracts';
import { environment } from '../../../environments/environment';
import {
  AlertasPort,
  AuditoriaPort,
  AuthPort,
  CompuertasPort,
  HidrologiaPort,
  IndicadoresPort,
  ManiobrasPort,
  PublicoPort,
  UsuariosPort,
  type FiltroManiobrasUi,
} from '../../core/ports';

const API = environment.apiUrl;
const p = <T>(o: Observable<T>) => firstValueFrom(o);

function params(o: Record<string, string | number | Date | undefined | null>): HttpParams {
  let hp = new HttpParams();
  for (const [k, v] of Object.entries(o)) {
    if (v === undefined || v === null || v === '') continue;
    hp = hp.set(k, v instanceof Date ? v.toISOString() : String(v));
  }
  return hp;
}

@Injectable()
export class HttpAuthAdapter extends AuthPort {
  private readonly http = inject(HttpClient);
  login(email: string, password: string) {
    return p(this.http.post<SesionDto>(`${API}/auth/login`, { email, password }));
  }
  refrescar() {
    return p(this.http.post<SesionDto>(`${API}/auth/refresh`, {}));
  }
  async logout() {
    await p(this.http.post<void>(`${API}/auth/logout`, {}));
  }
}

@Injectable()
export class HttpPublicoAdapter extends PublicoPort {
  private readonly http = inject(HttpClient);
  semaforo() {
    return p(this.http.get<SemaforoPublicoDto[]>(`${API}/publico/semaforo`));
  }
  zonas() {
    return p(this.http.get<Omit<ZonaRiesgoDto, 'suscritos'>[]>(`${API}/publico/zonas`));
  }
}

@Injectable()
export class HttpHidrologiaAdapter extends HidrologiaPort {
  private readonly http = inject(HttpClient);
  embalses() {
    return p(this.http.get<EstadoEmbalseDto[]>(`${API}/hidrologia/embalses`));
  }
  sensores(embalseId?: string) {
    return p(this.http.get<SensorDto[]>(`${API}/hidrologia/sensores`, { params: params({ embalseId }) }));
  }
  serie(q: { sensorId: string; desde: Date; hasta: Date; agregacion: 'RAW' | '5M' | '1H' }) {
    return p(this.http.get<SerieDto>(`${API}/hidrologia/series`, { params: params(q) }));
  }
  async cambiarEstadoSensor(sensorId: string, estado: EstadoSensor, motivo: string) {
    await p(this.http.patch<void>(`${API}/hidrologia/sensores/${sensorId}/estado`, { estado, motivo }));
  }
}

@Injectable()
export class HttpCompuertasAdapter extends CompuertasPort {
  private readonly http = inject(HttpClient);
  listar(embalseId?: string) {
    return p(this.http.get<CompuertaDto[]>(`${API}/compuertas`, { params: params({ embalseId }) }));
  }
  simular(compuertaId: string, aperturaPct: number) {
    return p(this.http.get<SimulacionDto>(`${API}/compuertas/${compuertaId}/simulacion`, { params: params({ aperturaPct }) }));
  }
}

@Injectable()
export class HttpManiobrasAdapter extends ManiobrasPort {
  private readonly http = inject(HttpClient);
  private readonly base = `${API}/maniobras`;
  listar(f: FiltroManiobrasUi) {
    return p(this.http.get<Pagina<ManiobraDto>>(this.base, { params: params({ ...f }) }));
  }
  detalle(id: string) {
    return p(this.http.get<ManiobraDto>(`${this.base}/${id}`));
  }
  solicitar(i: SolicitarManiobraInput) {
    return p(this.http.post<ManiobraDto>(this.base, i));
  }
  simular(id: string) {
    return p(this.http.post<{ maniobra: ManiobraDto; simulacion: SimulacionDto }>(`${this.base}/${id}/simular`, {}));
  }
  autorizar(id: string) {
    return p(this.http.post<ManiobraDto>(`${this.base}/${id}/autorizar`, {}));
  }
  ejecutar(id: string) {
    return p(this.http.post<ManiobraDto>(`${this.base}/${id}/ejecutar`, {}));
  }
  rechazar(id: string, motivo: string) {
    return p(this.http.post<ManiobraDto>(`${this.base}/${id}/rechazar`, { motivo }));
  }
  cancelar(id: string, motivo: string) {
    return p(this.http.post<ManiobraDto>(`${this.base}/${id}/cancelar`, { motivo }));
  }
  confirmarManual(id: string, i: ConfirmarManualInput) {
    return p(this.http.post<ManiobraDto>(`${this.base}/${id}/confirmar-manual`, i));
  }
}

@Injectable()
export class HttpAlertasAdapter extends AlertasPort {
  private readonly http = inject(HttpClient);
  listar(estado?: string) {
    return p(this.http.get<AlertaDto[]>(`${API}/alertas`, { params: params({ estado }) }));
  }
  zonas() {
    return p(this.http.get<ZonaRiesgoDto[]>(`${API}/alertas/zonas`));
  }
  emitir(i: EmitirAlertaInput) {
    return p(this.http.post<AlertaDto>(`${API}/alertas`, i));
  }
  confirmar(id: string, justificacion?: string) {
    return p(this.http.post<AlertaDto>(`${API}/alertas/${id}/confirmar`, justificacion ? { justificacion } : {}));
  }
  cerrar(id: string) {
    return p(this.http.post<AlertaDto>(`${API}/alertas/${id}/cerrar`, {}));
  }
}

@Injectable()
export class HttpUsuariosAdapter extends UsuariosPort {
  private readonly http = inject(HttpClient);
  listar(f: { texto?: string; rol?: RolCodigo; estado?: string; pagina: number; tamano: number }) {
    return p(this.http.get<Pagina<UsuarioDto>>(`${API}/usuarios`, { params: params(f) }));
  }
  crear(i: CrearUsuarioInput) {
    return p(this.http.post<UsuarioDto>(`${API}/usuarios`, i));
  }
  actualizar(id: string, i: ActualizarUsuarioInput) {
    return p(this.http.patch<UsuarioDto>(`${API}/usuarios/${id}`, i));
  }
}

@Injectable()
export class HttpAuditoriaAdapter extends AuditoriaPort {
  private readonly http = inject(HttpClient);
  listar(f: Partial<FiltroAuditoria> & { pagina: number; tamano: number }) {
    return p(this.http.get<Pagina<AuditEntryDto>>(`${API}/auditoria`, { params: params(f) }));
  }
  verificar() {
    return p(this.http.get<VerificacionCadenaDto>(`${API}/auditoria/verificacion`));
  }
}

@Injectable()
export class HttpIndicadoresAdapter extends IndicadoresPort {
  private readonly http = inject(HttpClient);
  calcular(desde: Date, hasta: Date) {
    return p(this.http.get<IndicadoresDto>(`${API}/indicadores`, { params: params({ desde, hasta }) }));
  }
}
