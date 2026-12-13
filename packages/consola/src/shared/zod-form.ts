import type { AbstractControl, FormGroup, ValidatorFn } from '@angular/forms';
import type { ZodTypeAny } from 'zod';

/**
 * Validación de formularios con los MISMOS esquemas Zod que usa la API (RF-08):
 * la regla se escribe una vez en @aquadam/contracts y se aplica en interfaz y backend.
 */
export function zodCampo(schema: ZodTypeAny): ValidatorFn {
  return (c: AbstractControl) => {
    const r = schema.safeParse(c.value);
    return r.success ? null : { zod: r.error.issues[0]?.message ?? 'Valor inválido' };
  };
}

/** Valida el formulario completo y marca cada control con su error. Devuelve los datos limpios o null. */
export function validarFormulario<T>(form: FormGroup, schema: ZodTypeAny): T | null {
  form.markAllAsTouched();
  const r = schema.safeParse(form.getRawValue());
  if (r.success) return r.data as T;
  for (const issue of r.error.issues) {
    const ctrl = form.get(issue.path.join('.'));
    ctrl?.setErrors({ ...(ctrl.errors ?? {}), zod: traducir(issue.message) });
  }
  return null;
}

/** Aplica errores de campo devueltos por la API ({campos}) al formulario. */
export function aplicarErroresApi(form: FormGroup, campos: Record<string, string>): void {
  for (const [k, msg] of Object.entries(campos)) form.get(k)?.setErrors({ zod: traducir(msg) });
}

export function errorDe(c: AbstractControl | null): string | null {
  if (!c || !c.touched || !c.errors) return null;
  return (c.errors['zod'] as string) ?? (c.errors['required'] ? 'Campo obligatorio' : 'Valor inválido');
}

const TRADUCCIONES: [RegExp, string][] = [
  [/Invalid email/i, 'Correo electrónico inválido'],
  [/at least (\d+) character/i, 'Mínimo $1 caracteres'],
  [/at most (\d+) character/i, 'Máximo $1 caracteres'],
  [/greater than or equal to (\d+)/i, 'Debe ser mayor o igual a $1'],
  [/less than or equal to (\d+)/i, 'Debe ser menor o igual a $1'],
  [/Expected integer/i, 'Debe ser un número entero'],
  [/Required/i, 'Campo obligatorio'],
  [/Invalid uuid/i, 'Seleccione una opción válida'],
];

function traducir(m: string): string {
  for (const [re, t] of TRADUCCIONES) {
    const r = m.match(re);
    if (r) return t.replace('$1', r[1] ?? '');
  }
  return m;
}
