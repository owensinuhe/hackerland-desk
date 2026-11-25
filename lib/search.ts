import { sql } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";

// Ayudas para las listas con búsqueda, filtros y paginación (solo servidor)

export type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

export const PAGE_SIZE = 25;

// ?q=a&q=b llega como arreglo: se toma el primero
export function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

// Texto buscado (?q=), recortado
export function searchTerm(value: string | string[] | undefined) {
  return (first(value) ?? "").trim().slice(0, 100);
}

// Página pedida (?page=), mínimo 1
export function pageNumber(value: string | string[] | undefined) {
  return Math.max(1, Number.parseInt(first(value) ?? "1", 10) || 1);
}

// Filtro (?status=…) solo si es uno de los valores permitidos; si no, se ignora
export function oneOf<T extends string>(options: readonly T[], value: string | string[] | undefined) {
  const text = first(value);
  return options.find((option) => option === text);
}

// Parámetros para los enlaces de paginación: quita los vacíos
export function linkParams(values: Record<string, string | undefined>) {
  return Object.fromEntries(
    Object.entries(values).filter((entry): entry is [string, string] => !!entry[1]),
  );
}

// % y _ son comodines en LIKE: si el usuario los escribe, se buscan como texto
export function escapeLike(value: string) {
  return value.replace(/[\\%_]/g, "\\$&");
}

// Deja solo los números de una columna (quita guiones y espacios); null → ""
export function onlyDigits(column: AnyPgColumn) {
  return sql`regexp_replace(coalesce(${column}, ''), '[^0-9]', '', 'g')`;
}