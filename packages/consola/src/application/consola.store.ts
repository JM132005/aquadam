import { DestroyRef, Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { debounceTime, filter } from 'rxjs';
import type { CompuertaDto, EstadoEmbalseDto, EventoTiempoReal, ManiobraDto, SensorDto } from '@aquadam/contracts';
import { CompuertasPort, HidrologiaPort, ManiobrasPort, TiempoRealPort } from '../core/ports';
import { SesionStore } from '../core/sesion.store';
import { ETIQUETAS } from '../shared/formato';

export interface Alarma {
  id: string;
  severidad: 'critico' | 'serio' | 'advertencia';
  texto: string;
  origen: string;
  ruta: string[];
  desde: string;
}

const PESO = { critico: 3, serio: 2, advertencia: 1 } as const;

/**
 * Estado compartido de la consola (capa de APLICACIÓN del cliente).
 * Carga embalses, compuertas, sensores y maniobras activas por los puertos y se refresca con los
 * eventos en vivo. De aquí salen también las alarmas activas de la barra superior.
 */
@Injectable({ providedIn: 'root' })
export class ConsolaStore {
  private readonly hidrologia = inject(HidrologiaPort);
  private readonly compuertasPort = inject(CompuertasPort);
  private readonly maniobrasPort = inject(ManiobrasPort);
  private readonly tiempoReal = inject(TiempoRealPort);
  private readonly sesion = inject(SesionStore);

  readonly embalses = signal<EstadoEmbalseDto[]>([]);
  readonly compuertas = signal<CompuertaDto[]>([]);
  readonly sensores = signal<SensorDto[]>([]);
  readonly maniobrasActivas = signal<ManiobraDto[]>([]);
  readonly ultimosEventos = signal<EventoTiempoReal[]>([]);
  readonly actualizadoEn = signal<Date | null>(null);
  readonly cargando = signal(false);
  readonly reconocidas = signal<Set<string>>(new Set());
  readonly conexion = this.tiempoReal.estado;

  private iniciado = false;

  iniciar(destroy: DestroyRef): void {
    if (this.iniciado) return;
    this.iniciado = true;
    void this.refrescar();
    this.tiempoReal.eventos$.pipe(takeUntilDestroyed(destroy)).subscribe((e) => {
      this.ultimosEventos.update((l) => [e, ...l].slice(0, 60));
      // El mapa y el tablero cambian al instante; el estado completo se consolida después con refrescar().
      if (e.tipo === 'SEMAFORO') {
        this.embalses.update((es) => es.map((x) => (x.embalse.id === e.embalseId ? { ...x, semaforo: e.actual, ultimaLectura: e.ts } : x)));
      } else if (e.tipo === 'LECTURA' && e.calidad !== 'DESCARTADA') {
        this.embalses.update((es) => es.map((x) => (x.embalse.id === e.embalseId ? { ...x, ultimaLectura: e.ts } : x)));
      }
      if (e.tipo === 'COMPUERTA') {
        this.compuertas.update((cs) => cs.map((c) => (c.id === e.compuertaId ? { ...c, aperturaPct: e.aperturaPct, estado: e.estado } : c)));
      }
    });
    // Las lecturas llegan en ráfagas: se consolida el estado como máximo cada 2 s.
    this.tiempoReal.eventos$
      .pipe(filter((e) => e.tipo !== 'LECTURA' || e.calidad !== 'DESCARTADA'), debounceTime(2000), takeUntilDestroyed(destroy))
      .subscribe(() => void this.refrescar());
    const t = setInterval(() => void this.refrescar(), 30_000); // red de seguridad si el canal en vivo se cae
    destroy.onDestroy(() => {
      clearInterval(t);
      this.iniciado = false;
    });
  }

  async refrescar(): Promise<void> {
    if (!this.sesion.autenticado()) return;
    this.cargando.set(true);
    try {
      const puedeTablero = this.sesion.tiene('TABLERO_VER');
      const [e, c, s, m] = await Promise.all([
        this.hidrologia.embalses(),
        this.compuertasPort.listar(),
        this.hidrologia.sensores(),
        puedeTablero ? this.maniobrasPort.listar({ pagina: 1, tamano: 50 }) : Promise.resolve({ items: [] as ManiobraDto[] }),
      ]);
      this.embalses.set(e);
      this.compuertas.set(c);
      this.sensores.set(s);
      this.maniobrasActivas.set(m.items.filter((x) => !['EJECUTADA', 'CONFIRMADA_MANUAL', 'RECHAZADA', 'CANCELADA'].includes(x.estado)));
      this.actualizadoEn.set(new Date());
    } catch {
      /* el banner de conexión ya informa; se reintenta en el siguiente ciclo */
    } finally {
      this.cargando.set(false);
    }
  }

  /** Alarmas activas, ordenadas por severidad. Lo normal no genera alarma. */
  readonly alarmas = computed<Alarma[]>(() => {
    const out: Alarma[] = [];
    for (const e of this.embalses()) {
      if (e.semaforo !== 'VERDE') {
        out.push({
          id: `sem-${e.embalse.id}-${e.semaforo}`,
          severidad: e.semaforo === 'ROJO' ? 'critico' : e.semaforo === 'NARANJA' ? 'serio' : 'advertencia',
          texto: `${e.embalse.nombre}: nivel en ${ETIQUETAS[e.semaforo]?.toLowerCase()} (${e.nivelActualM?.toFixed(2) ?? '—'} m)`,
          origen: 'Hidrología',
          ruta: ['/consola/embalses', e.embalse.id],
          desde: e.ultimaLectura ?? '',
        });
      }
    }
    for (const m of this.maniobrasActivas()) {
      if (m.estado === 'REQUIERE_MANUAL') {
        out.push({ id: `man-${m.id}`, severidad: 'critico', texto: `${m.compuertaCodigo}: requiere apertura manual en campo`, origen: 'Maniobras', ruta: ['/consola/maniobras'], desde: m.actualizadaEn });
      }
    }
    for (const s of this.sensores()) {
      if (s.estado === 'FALLA') out.push({ id: `sen-${s.id}`, severidad: 'serio', texto: `Sensor ${s.codigo} en falla`, origen: 'Sensores', ruta: ['/consola/embalses', s.embalseId], desde: s.ultimoHeartbeat ?? '' });
      else if (s.ultimoHeartbeat && Date.now() - new Date(s.ultimoHeartbeat).getTime() > 10 * 60_000) {
        out.push({ id: `hb-${s.id}`, severidad: 'advertencia', texto: `Sensor ${s.codigo} sin datos hace más de 10 min`, origen: 'Sensores', ruta: ['/consola/embalses', s.embalseId], desde: s.ultimoHeartbeat });
      }
    }
    return out.sort((a, b) => PESO[b.severidad] - PESO[a.severidad]);
  });

  readonly sinReconocer = computed(() => this.alarmas().filter((a) => !this.reconocidas().has(a.id)));

  reconocer(id: string): void {
    this.reconocidas.update((s) => new Set(s).add(id));
  }

  reconocerTodas(): void {
    this.reconocidas.set(new Set(this.alarmas().map((a) => a.id)));
  }
}
