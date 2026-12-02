"use server";

import { and, eq, isNotNull } from "drizzle-orm";
import { refresh } from "next/cache";
import { redirect, RedirectType } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { contracts } from "@/db/schema/contracts";
import { devices } from "@/db/schema/devices";
import { sites } from "@/db/schema/network";
import { tickets } from "@/db/schema/tickets";
import { coordinatesField } from "@/lib/coordinates";
import { type FormState, isUniqueViolation, optionalText, readFields } from "@/lib/form-utils";
import { requireSession } from "@/lib/session";

// =================== Nodo (página propia) ===================

const SiteSchema = z.object({
  name: z.string().trim().min(1, "Escribe el nombre del nodo.").max(100, "Máximo 100 caracteres."),
  municipalityCode: z.string().regex(/^\d{4}$/, "Elige un municipio."),
  sector: optionalText(100),
  neighborhood: optionalText(150),
  description: optionalText(1000),
  coordinates: coordinatesField, // → { latitude, longitude }
});

// departmentCode solo filtra municipios: no se guarda, pero se devuelve si hay error
const FIELDS = [
  "name", "departmentCode", "municipalityCode", "sector", "neighborhood", "description", "coordinates",
] as const;
type Field = (typeof FIELDS)[number];

export type SiteFormState = FormState<Field>;

const NAME_TAKEN = { name: ["Ya existe un nodo con ese nombre."] };

export async function createSite(_prev: SiteFormState, formData: FormData): Promise<SiteFormState> {
  await requireSession();

  const values = readFields(formData, FIELDS);
  const parsed = SiteSchema.safeParse(values);
  if (!parsed.success) {
    return {
      error: "Revisa los campos marcados.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
      values,
    };
  }

  const { coordinates, ...site } = parsed.data;

  let siteId: number;
  try {
    const [created] = await db
      .insert(sites)
      .values({ ...site, ...coordinates })
      .returning({ id: sites.id });
    siteId = created.id;
  } catch (err) {
    if (isUniqueViolation(err, "sites_name_unique")) return { fieldErrors: NAME_TAKEN, values };
    throw err;
  }

  redirect(`/dashboard/network/${siteId}`, RedirectType.replace);
}

// id llega con .bind(null, id) desde la página de editar
export async function updateSite(
  id: number,
  _prev: SiteFormState,
  formData: FormData,
): Promise<SiteFormState> {
  await requireSession();

  const values = readFields(formData, FIELDS);
  const parsed = SiteSchema.safeParse(values);
  if (!parsed.success) {
    return {
      error: "Revisa los campos marcados.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
      values,
    };
  }

  const { coordinates, ...site } = parsed.data;

  let updated: { id: number }[];
  try {
    updated = await db
      .update(sites)
      .set({ ...site, ...coordinates })
      .where(eq(sites.id, id))
      .returning({ id: sites.id });
  } catch (err) {
    if (isUniqueViolation(err, "sites_name_unique")) return { fieldErrors: NAME_TAKEN, values };
    throw err;
  }

  if (updated.length === 0) return { error: "Este nodo ya no existe.", values };

  redirect(`/dashboard/network/${id}`, RedirectType.replace);
}

// Solo si no tiene contratos, equipos ni tickets
export async function deleteSite(id: number): Promise<{ error?: string }> {
  await requireSession();

  const [contract, device, ticket] = await Promise.all([
    db.query.contracts.findFirst({ where: eq(contracts.siteId, id), columns: { id: true } }),
    db.query.devices.findFirst({ where: eq(devices.siteId, id), columns: { id: true } }),
    db.query.tickets.findFirst({ where: eq(tickets.siteId, id), columns: { id: true } }),
  ]);
  if (contract) return { error: "No se puede eliminar: hay contratos registrados en este nodo (aunque estén cancelados)." };
  if (device) return { error: "No se puede eliminar: el nodo tiene equipos. Retíralos primero desde la ficha del nodo." };
  if (ticket) return { error: "No se puede eliminar: el nodo tiene tickets registrados." };

  await db.delete(sites).where(eq(sites.id, id));
  redirect("/dashboard/network", RedirectType.replace);
}

// =================== Equipos WAN del nodo (modal) ===================

const AssignSchema = z.object({
  deviceId: z.string().regex(/^\d{1,9}$/, "Elige un equipo.").transform(Number),
});

type AssignState = FormState<"deviceId">;

// Instala un WAN que está en bodega en este nodo
export async function assignSiteDevice(
  siteId: number,
  _prev: AssignState,
  formData: FormData,
): Promise<AssignState> {
  await requireSession();

  const values = readFields(formData, ["deviceId"] as const);
  const parsed = AssignSchema.safeParse(values);
  if (!parsed.success) {
    return {
      error: "Revisa los campos marcados.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
      values,
    };
  }

  const site = await db.query.sites.findFirst({ where: eq(sites.id, siteId), columns: { id: true } });
  if (!site) return { error: "Este nodo ya no existe.", values };

  const device = await db.query.devices.findFirst({
    where: eq(devices.id, parsed.data.deviceId),
    columns: { status: true },
    with: { model: { columns: { type: true } } },
  });
  if (!device || device.status !== "in_stock" || device.model.type !== "wan") {
    return { fieldErrors: { deviceId: ["Ese equipo ya no está disponible en bodega."] }, values };
  }

  await db
    .update(devices)
    .set({ status: "installed", siteId, contractId: null })
    .where(and(eq(devices.id, parsed.data.deviceId), eq(devices.status, "in_stock")));

  refresh();
  return { ok: true };
}

// Quita un equipo del nodo → vuelve a bodega
export async function removeSiteDevice(deviceId: number): Promise<{ error?: string }> {
  await requireSession();

  await db
    .update(devices)
    .set({ status: "in_stock", siteId: null })
    .where(and(eq(devices.id, deviceId), isNotNull(devices.siteId)));

  refresh();
  return {};
}
