export interface DomainEvent<T extends Record<string, unknown> = Record<string, unknown>> {
  readonly tipo: string;
  readonly agregadoId: string;
  readonly ocurridoEn: Date;
  readonly datos: T;
}
