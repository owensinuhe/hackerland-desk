import { and, eq, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { contracts, contractStatus } from "@/db/schema/contracts";
import { customers } from "@/db/schema/customers";
import { devices, deviceStatus } from "@/db/schema/devices";
import { equipmentModels, equipmentType } from "@/db/schema/network";

// Ayudas para las listas con búsqueda, filtros y paginación, y para la descarga
// de Excel (solo servidor: consulta la base)

export type QueryParams = { [key: string]: string | string[] | undefined };
export type SearchParams = Promise<QueryParams>;

export const PAGE_SIZE = 25;

// Tope de filas del Excel (sin el límite de 25 de la lista)
export const EXPORT_LIMIT = 10_000;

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

// ---------- Descarga de Excel ----------

export type ExportModule = "customers" | "contracts" | "equipment" | "network" | "plans";

// Enlace "Descargar Excel" con la búsqueda y los filtros que se están viendo
export function exportHref(module: ExportModule, filters: Record<string, string | undefined> = {}) {
  const query = new URLSearchParams(linkParams(filters)).toString();
  return `/dashboard/export/${module}${query ? `?${query}` : ""}`;
}

// ---------- Filtros de cada módulo ----------
// Los usan la lista (page.tsx) y la descarga de Excel: así los dos muestran lo mismo.
// Devuelven los filtros leídos (para los enlaces) y el "where" para Drizzle.

// Cada palabra debe aparecer en el texto, sin importar tildes ni mayúsculas
function allWords(text: SQL, term: string) {
  const words = term.split(/\s+/).filter(Boolean).slice(0, 5);
  return and(...words.map((word) => sql`unaccent(${text}) ILIKE unaccent(${`%${escapeLike(word)}%`})`));
}

const customerFullName = sql`concat_ws(' ', ${customers.firstName}, ${customers.lastName})`;

// Clientes (?q=): nombre o empresa; identificación; teléfonos (con 4 dígitos o más)
export function customerFilters(params: QueryParams) {
  const q = searchTerm(params.q);
  return { filters: { q }, where: customerSearch(q) };
}

function customerSearch(term: string): SQL | undefined {
  if (!term) return undefined;

  const conditions: (SQL | undefined)[] = [allWords(customerFullName, term)];

  const idNumber = term.replace(/[\s-]/g, "");
  if (/^[0-9a-z]{4,}$/i.test(idNumber)) {
    conditions.push(ilike(customers.idNumber, `%${escapeLike(idNumber)}%`));
  }

  const digits = term.replace(/\D/g, "");
  if (digits.length >= 4) {
    const pattern = `%${digits}%`;
    conditions.push(
      sql`${onlyDigits(customers.phone)} LIKE ${pattern}`,
      sql`${onlyDigits(customers.phone2)} LIKE ${pattern}`,
    );
  }

  return or(...conditions);
}

// Contratos (?q=, ?status=): nombre del cliente, IP (empieza con…) o N.º de contrato
export function contractFilters(params: QueryParams) {
  const q = searchTerm(params.q);
  const status = oneOf(contractStatus.enumValues, params.status);
  return {
    filters: { q, status },
    where: and(contractSearch(q), status ? eq(contracts.status, status) : undefined),
  };
}

function contractSearch(term: string): SQL | undefined {
  if (!term) return undefined;

  const conditions: (SQL | undefined)[] = [
    inArray(
      contracts.customerId,
      db.select({ id: customers.id }).from(customers).where(allWords(customerFullName, term)),
    ),
  ];
  if (/^[\d.]+$/.test(term)) conditions.push(sql`host(${contracts.ip}) LIKE ${`${term}%`}`);
  if (/^\d{1,9}$/.test(term)) conditions.push(eq(contracts.id, Number(term)));

  return or(...conditions);
}

// Equipos (?q=, ?type=, ?status=): serie, marca y modelo, MAC (sin importar separadores) o IP
export function deviceFilters(params: QueryParams) {
  const q = searchTerm(params.q);
  const type = oneOf(equipmentType.enumValues, params.type);
  const status = oneOf(deviceStatus.enumValues, params.status);
  return {
    filters: { q, type, status },
    where: and(
      deviceSearch(q),
      // El tipo está en el modelo: aparatos cuyo modelo es de ese tipo
      type
        ? inArray(
            devices.modelId,
            db.select({ id: equipmentModels.id }).from(equipmentModels).where(eq(equipmentModels.type, type)),
          )
        : undefined,
      status ? eq(devices.status, status) : undefined,
    ),
  };
}

function deviceSearch(term: string): SQL | undefined {
  if (!term) return undefined;

  const conditions: (SQL | undefined)[] = [
    ilike(devices.serialNumber, `%${escapeLike(term)}%`),
    inArray(
      devices.modelId,
      db
        .select({ id: equipmentModels.id })
        .from(equipmentModels)
        .where(allWords(sql`concat_ws(' ', ${equipmentModels.brand}, ${equipmentModels.model})`, term)),
    ),
  ];

  const hex = term.replace(/[\s:.-]/g, "").toLowerCase();
  if (/^[0-9a-f]{4,12}$/.test(hex)) {
    conditions.push(sql`replace(${devices.mac}::text, ':', '') LIKE ${`%${hex}%`}`);
  }

  if (/^[\d.]+$/.test(term)) {
    conditions.push(sql`host(${devices.ip}) LIKE ${`${term}%`}`);
  }

  return or(...conditions);
}
