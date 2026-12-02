"use server";

import { and, eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { redirect, RedirectType } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { devices } from "@/db/schema/devices";
import { equipmentModels } from "@/db/schema/network";
import { tickets } from "@/db/schema/tickets";
import { type FormState, isUniqueViolation, readFields } from "@/lib/form-utils";
import { requireSession } from "@/lib/session";

// =================== Modelos (modal) ===================

const ModelSchema = z.object({
  type: z.enum(["lan", "tv", "wan"], { error: "Elige el tipo." }),
  brand: z.string().trim().min(1, "Escribe la marca.").max(100, "Máximo 100 caracteres."),
  model: z.string().trim().min(1, "Escribe el modelo.").max(100, "Máximo 100 caracteres."),
});

const MODEL_FIELDS = ["type", "brand", "model"] as const;
export type EquipmentModelFormState = FormState<(typeof MODEL_FIELDS)[number]>;

const MODEL_TAKEN = { model: ["Ya existe ese modelo para esa marca."] };

export async function createModel(
  _prev: EquipmentModelFormState,
  formData: FormData,
): Promise<EquipmentModelFormState> {
  await requireSession();

  const values = readFields(formData, MODEL_FIELDS);
  const parsed = ModelSchema.safeParse(values);
  if (!parsed.success) {
    return {
      error: "Revisa los campos marcados.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
      values,
    };
  }

  try {
    await db.insert(equipmentModels).values(parsed.data);
  } catch (err) {
    if (isUniqueViolation(err, "equipment_models_brand_model_unique")) {
      return { fieldErrors: MODEL_TAKEN, values };
    }
    throw err;
  }

  refresh();
  return { ok: true };
}

export async function updateModel(
  id: number,
  _prev: EquipmentModelFormState,
  formData: FormData,
): Promise<EquipmentModelFormState> {
  await requireSession();

  const values = readFields(formData, MODEL_FIELDS);
  const parsed = ModelSchema.safeParse(values);
  if (!parsed.success) {
    return {
      error: "Revisa los campos marcados.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
      values,
    };
  }

  const current = await db.query.equipmentModels.findFirst({
    where: eq(equipmentModels.id, id),
    columns: { type: true },
  });
  if (!current) return { error: "Este modelo ya no existe.", values };

  // Cambiar el tipo rompería las reglas de ubicación de los aparatos que ya existen
  if (current.type !== parsed.data.type) {
    const device = await db.query.devices.findFirst({
      where: eq(devices.modelId, id),
      columns: { id: true },
    });
    if (device) {
      return { fieldErrors: { type: ["No se puede cambiar el tipo: ya hay aparatos de este modelo."] }, values };
    }
  }

  try {
    await db.update(equipmentModels).set(parsed.data).where(eq(equipmentModels.id, id));
  } catch (err) {
    if (isUniqueViolation(err, "equipment_models_brand_model_unique")) {
      return { fieldErrors: MODEL_TAKEN, values };
    }
    throw err;
  }

  refresh();
  return { ok: true };
}

// Solo si no tiene aparatos
export async function deleteModel(id: number): Promise<{ error?: string }> {
  await requireSession();

  const device = await db.query.devices.findFirst({
    where: eq(devices.modelId, id),
    columns: { id: true },
  });
  if (device) return { error: "No se puede eliminar: hay aparatos registrados con este modelo." };

  await db.delete(equipmentModels).where(eq(equipmentModels.id, id));
  refresh();
  return {};
}

// =================== Aparatos (página propia) ===================
// El formulario no tiene estado: todo equipo nace en bodega. El estado cambia desde
// otros flujos: asignar a un contrato o a un nodo (Instalado), quitarlo de ahí o cancelar
// el contrato (En bodega), y el botón Retirar (Retirado).

const DeviceSchema = z.object({
  modelId: z.string().regex(/^\d{1,9}$/, "Elige un modelo.").transform(Number),
  serialNumber: z.string().trim().min(1, "Escribe el número de serie.").max(100, "Máximo 100 caracteres."),
  // Opcional. Acepta AA:BB:CC:DD:EE:FF, AA-BB-…, AABB.CCDD.EEFF o AABBCCDDEEFF → guarda "aa:bb:cc:dd:ee:ff"
  mac: z
    .string()
    .trim()
    .transform((value, ctx) => {
      if (value === "") return null;
      const hex = value.replace(/[\s:.-]/g, "");
      if (!/^[0-9a-fA-F]{12}$/.test(hex)) {
        ctx.addIssue({ code: "custom", message: "MAC no válida. Ej.: AA:BB:CC:DD:EE:FF" });
        return z.NEVER;
      }
      return hex.toLowerCase().replace(/(..)(?!$)/g, "$1:");
    }),
  ip: z
    .string()
    .trim()
    .refine((value) => value === "" || z.ipv4().safeParse(value).success, "IP no válida. Ej.: 192.168.1.10")
    .transform((value) => value || null),
});

const DEVICE_FIELDS = ["modelId", "serialNumber", "mac", "ip"] as const;
type DeviceField = (typeof DEVICE_FIELDS)[number];
export type DeviceFormState = FormState<DeviceField>;

type FieldErrors = Partial<Record<DeviceField, string[]>>;

// Serie o MAC repetidas → error debajo del campo
function duplicateErrors(err: unknown): FieldErrors | null {
  if (isUniqueViolation(err, "devices_serial_number_unique")) {
    return { serialNumber: ["Ya existe un equipo con ese número de serie."] };
  }
  if (isUniqueViolation(err, "devices_mac_unique")) return { mac: ["Ya existe un equipo con esa MAC."] };
  return null;
}

export async function createDevice(
  _prev: DeviceFormState,
  formData: FormData,
): Promise<DeviceFormState> {
  await requireSession();

  const values = readFields(formData, DEVICE_FIELDS);
  const parsed = DeviceSchema.safeParse(values);
  if (!parsed.success) {
    return {
      error: "Revisa los campos marcados.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
      values,
    };
  }

  const model = await db.query.equipmentModels.findFirst({
    where: eq(equipmentModels.id, parsed.data.modelId),
    columns: { id: true },
  });
  if (!model) return { fieldErrors: { modelId: ["Elige un modelo."] }, values };

  try {
    await db.insert(devices).values({ ...parsed.data, status: "in_stock" });
  } catch (err) {
    const fieldErrors = duplicateErrors(err);
    if (fieldErrors) return { fieldErrors, values };
    throw err;
  }

  redirect("/dashboard/equipment", RedirectType.replace);
}

// Corregir datos mal ingresados. id llega con .bind(null, id) desde la página de editar
export async function updateDevice(
  id: number,
  _prev: DeviceFormState,
  formData: FormData,
): Promise<DeviceFormState> {
  await requireSession();

  const values = readFields(formData, DEVICE_FIELDS);
  const parsed = DeviceSchema.safeParse(values);
  if (!parsed.success) {
    return {
      error: "Revisa los campos marcados.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
      values,
    };
  }

  const [current, model] = await Promise.all([
    db.query.devices.findFirst({
      where: eq(devices.id, id),
      columns: { status: true },
      with: { model: { columns: { type: true } } },
    }),
    db.query.equipmentModels.findFirst({
      where: eq(equipmentModels.id, parsed.data.modelId),
      columns: { type: true },
    }),
  ]);
  if (!current) return { error: "Este equipo ya no existe.", values };
  if (!model) return { fieldErrors: { modelId: ["Elige un modelo."] }, values };

  // Instalado: el tipo decide dónde puede estar (LAN/TV en contratos, WAN en nodos)
  if (current.status === "installed" && model.type !== current.model.type) {
    return {
      fieldErrors: { modelId: ["Está instalado: solo se puede cambiar por un modelo del mismo tipo."] },
      values,
    };
  }

  try {
    await db.update(devices).set(parsed.data).where(eq(devices.id, id));
  } catch (err) {
    const fieldErrors = duplicateErrors(err);
    if (fieldErrors) return { fieldErrors, values };
    throw err;
  }

  redirect("/dashboard/equipment", RedirectType.replace);
}

// Botón Retirar: sale de uso pero sigue en el inventario. Solo si está en bodega.
export async function retireDevice(id: number): Promise<{ error?: string }> {
  await requireSession();

  const updated = await db
    .update(devices)
    .set({ status: "retired" })
    .where(and(eq(devices.id, id), eq(devices.status, "in_stock")))
    .returning({ id: devices.id });
  if (updated.length === 0) {
    return { error: "Solo se puede retirar un equipo que está en bodega. Quítalo primero de su contrato o nodo." };
  }

  refresh();
  return {};
}

// Botón Eliminar: para equipos creados por error. Solo en bodega y sin tickets.
export async function deleteDevice(id: number): Promise<{ error?: string }> {
  await requireSession();

  const [device, ticket] = await Promise.all([
    db.query.devices.findFirst({ where: eq(devices.id, id), columns: { status: true } }),
    db.query.tickets.findFirst({ where: eq(tickets.deviceId, id), columns: { id: true } }),
  ]);
  if (!device) return {};
  if (device.status !== "in_stock") return { error: "Solo se puede eliminar un equipo que está en bodega." };
  if (ticket) return { error: "No se puede eliminar: el equipo aparece en tickets. Puedes retirarlo." };

  await db.delete(devices).where(and(eq(devices.id, id), eq(devices.status, "in_stock")));
  refresh();
  return {};
}
