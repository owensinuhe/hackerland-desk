import { getCountries, getCountryCallingCode, Metadata, parsePhoneNumberFromString } from "libphonenumber-js";

// Formatos y textos para mostrar datos (sirve en servidor y en cliente)

const lempiras = new Intl.NumberFormat("es-HN", { style: "currency", currency: "HNL" });
const dateTime = new Intl.DateTimeFormat("es-HN", { dateStyle: "long", timeZone: "America/Tegucigalpa" });
const dayOnly = new Intl.DateTimeFormat("es-HN", { dateStyle: "long", timeZone: "UTC" });

// "650.00" → "L 650.00"
export function formatLempiras(value: string | number) {
  return lempiras.format(Number(value));
}

// Columnas timestamp (created_at…): en hora de Honduras (Vercel corre en UTC)
export function formatDate(date: Date) {
  return dateTime.format(date);
}

// Columnas date sin hora (installed_at): llegan como "2026-11-24".
// Se leen en UTC para que no se corran un día por la zona horaria.
export function formatDay(value: string) {
  return dayOnly.format(new Date(`${value}T00:00:00Z`));
}

// Nombre para mostrar: individuo = nombres + apellidos; empresa = solo el nombre
export function customerName(customer: { firstName: string; lastName: string | null }) {
  return [customer.firstName, customer.lastName].filter(Boolean).join(" ");
}

// ---------- Teléfonos ----------

// "+50499998888" → "+504 9999 8888" (si no se puede leer, tal cual)
export function formatPhone(value: string) {
  return parsePhoneNumberFromString(value)?.formatInternational() ?? value;
}

// "+50499998888" → { country: "HN", number: "99998888" } (para llenar el formulario al editar)
export function splitPhone(value: string | null) {
  const phone = value ? parsePhoneNumberFromString(value) : undefined;
  if (!phone) return { country: "HN", number: value ?? "" };
  // Países que comparten prefijo (+1…): si no se distingue, el primero con ese prefijo
  const country =
    phone.country ?? getCountries().find((c) => getCountryCallingCode(c) === phone.countryCallingCode) ?? "HN";
  return { country, number: phone.nationalNumber };
}

export type PhoneCountry = { code: string; label: string; callingCode: string; maxDigits: number };

// Todos los países para el selector de prefijo: "Honduras (+504)", en orden alfabético.
// Se arma en el servidor y se pasa al formulario (así el navegador no carga la librería).
export function phoneCountries(): PhoneCountry[] {
  const names = new Intl.DisplayNames(["es"], { type: "region" });
  const metadata = new Metadata();
  return getCountries()
    .map((code) => {
      metadata.selectNumberingPlan(code);
      const callingCode = getCountryCallingCode(code);
      return {
        code,
        label: `${names.of(code) ?? code} (+${callingCode})`,
        callingCode,
        maxDigits: Math.max(...metadata.numberingPlan!.possibleLengths()),
      };
    })
    .sort((a, b) => a.label.localeCompare(b.label, "es"));
}

// ---------- Textos de los enums de la base ----------

export const equipmentTypeLabels = { lan: "LAN", tv: "TV", wan: "WAN" } as const;

export const customerTypeLabels = { individual: "Individuo", company: "Empresa" } as const;

export const idTypeLabels = { dni: "DNI", passport: "Pasaporte", rtn: "RTN" } as const;

export const contractStatusLabels = {
  active: "Activo",
  suspended: "Suspendido",
  cancelled: "Cancelado",
} as const;

export const deviceStatusLabels = {
  in_stock: "En bodega",
  installed: "Instalado",
  retired: "Retirado",
} as const;

export const ticketCategoryLabels = {
  wan: "Red (WAN)",
  lan: "Cliente (LAN)",
  tv: "TV",
  other: "Otro",
} as const;

export const ticketPriorityLabels = {
  low: "Baja",
  medium: "Media",
  high: "Alta",
  urgent: "Urgente",
} as const;

export const ticketStatusLabels = {
  open: "Abierto",
  in_progress: "En proceso",
  resolved: "Resuelto",
  closed: "Cerrado",
} as const;

// ---------- Color de la etiqueta (Badge) por estado ----------

export const contractStatusTones = { active: "green", suspended: "amber", cancelled: "gray" } as const;
export const deviceStatusTones = { in_stock: "blue", installed: "green", retired: "red" } as const;
