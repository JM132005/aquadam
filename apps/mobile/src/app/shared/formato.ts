import { Pipe, type PipeTransform } from '@angular/core';

/** Etiquetas en lenguaje llano (las mismas de la web, apps/web/src/app/shared/formato.ts). */
export const ETIQUETAS: Record<string, string> = {
  VERDE: 'Normal',
  AMARILLO: 'Vigilancia',
  NARANJA: 'Alerta',
  ROJO: 'Emergencia',
  ALTO: 'Riesgo alto',
  MEDIO: 'Riesgo medio',
  BAJO: 'Riesgo bajo',
  EMITIDA: 'Alerta emitida',
  CONFIRMADA: 'Evacuación confirmada',
  CERRADA: 'Cerrada',
  CIUDADANO: 'Ciudadano',
  OPERADOR: 'Operador de campo',
};

@Pipe({ name: 'etiqueta', standalone: true })
export class EtiquetaPipe implements PipeTransform {
  transform(v: string | null | undefined): string {
    return v ? (ETIQUETAS[v] ?? v) : '—';
  }
}

@Pipe({ name: 'num', standalone: true })
export class NumPipe implements PipeTransform {
  transform(v: number | null | undefined, decimales = 0): string {
    return v === null || v === undefined ? '—' : v.toLocaleString('es-EC', { minimumFractionDigits: decimales, maximumFractionDigits: decimales });
  }
}

@Pipe({ name: 'haceCuanto', standalone: true })
export class HaceCuantoPipe implements PipeTransform {
  transform(iso: string | null | undefined): string {
    if (!iso) return 'sin datos';
    const min = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
    if (min < 1) return 'hace un momento';
    if (min < 60) return `hace ${min} min`;
    const h = Math.round(min / 60);
    return h < 24 ? `hace ${h} h` : new Date(iso).toLocaleDateString('es-EC');
  }
}
