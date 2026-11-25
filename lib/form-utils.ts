import { z } from "zod";

// Lo que devuelve una Server Action de formulario.
// F = nombres de los campos (ej. "name" | "price").
export type FormState<F extends string> = {
  ok?: true; // para modales: se guardó bien y se puede cerrar
  error?: string; // mensaje general arriba del botón
  fieldErrors?: Partial<Record<F, string[]>>; // errores debajo de cada campo
  values?: Partial<Record<F, string>>; // lo que escribió el usuario, para no perderlo si hay error
};

// Lee del formulario solo los campos indicados, siempre como texto.
// Un checkbox sin marcar no se envía, por eso queda como "".
export function readFields<F extends string>(
  formData: FormData,
  fields: readonly F[],
): Record<F, string> {
  return Object.fromEntries(
    fields.map((field) => [field, String(formData.get(field) ?? "")]),
  ) as Record<F, string>;
}

// Texto opcional para Zod: recorta espacios y guarda "" como null
export const optionalText = (max: number) =>
  z.string().trim().max(max, `Máximo ${max} caracteres.`).transform((value) => value || null);

// ¿El error es "valor repetido" (código 23505 de Postgres) en esa restricción?
// Drizzle envuelve el error de pg, por eso se revisa también err.cause.
export function isUniqueViolation(err: unknown, constraint: string) {
  const pgError = err instanceof Error && err.cause ? err.cause : err;
  return (
    typeof pgError === "object" &&
    pgError !== null &&
    "code" in pgError &&
    pgError.code === "23505" &&
    "constraint" in pgError &&
    pgError.constraint === constraint
  );
}