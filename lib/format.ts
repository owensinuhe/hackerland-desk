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

// ---------- Textos de los enums de la base ----------

export const equipmentTypeLabels = { lan: "LAN", tv: "TV", wan: "WAN" } as const;

export const serviceStatusLabels = {
  active: "Activo",
  suspended: "Suspendido",
  cancelled: "Cancelado",
} as const;

export const deviceStatusLabels = {
  in_stock: "En bodega",
  installed: "Instalado",
  damaged: "Dañado",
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

export const serviceStatusTones = { active: "green", suspended: "amber", cancelled: "gray" } as const;
export const deviceStatusTones = { in_stock: "blue", installed: "green", damaged: "red" } as const;