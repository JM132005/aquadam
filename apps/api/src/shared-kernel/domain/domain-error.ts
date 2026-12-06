/**
 * Error de dominio: una regla de negocio fue violada.
 * El código coincide con una clave de MENSAJES_ERROR en @aquadam/contracts
 * (lo verifica el test shared-kernel/__tests__/domain/catalogo-errores.test.ts).
 */
export class DomainError extends Error {
  /** true cuando un caso de uso ya registró el intento en auditoría (evita duplicados en el filtro HTTP). */
  auditado = false;

  constructor(
    public readonly codigo: string,
    mensajeTecnico: string,
    public readonly detalle: Record<string, unknown> = {},
  ) {
    super(mensajeTecnico);
    this.name = 'DomainError';
  }
}

export const esDomainError = (e: unknown): e is DomainError => e instanceof DomainError;
