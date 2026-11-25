"use server";

import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { redirect, RedirectType } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { devices } from "@/db/schema/devices";
import { equipmentModels } from "@/db/schema/network";
import { type FormState, isUniqueViolation, optionalText, readFields } from "@/lib/form-utils";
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

const DeviceSchema = z.object({
  modelId: z.string().regex(/^\d{1,9}$/, "Elige un modelo.").transform(Number),
  code: z.string().trim().min(1, "Escribe el código.").max(50, "Máximo 50 caracteres."),
  // Acepta AA:BB:CC:DD:EE:FF, AA-BB-…, AABB.CCDD.EEFF o AABBCCDDEEFF → guarda "aa:bb:cc:dd:ee:ff"
  mac: z
    .string()
    .trim()
    .transform((value, ctx) => {
      const hex = value.replace(/[\s:.-]/g, "");
      if (!/^[0-9a-fA-F]{12}$/.test(hex)) {
        ctx.addIssue({
          code: "custom",
          message: value ? "MAC no válida. Ej.: AA:BB:CC:DD:EE:FF" : "Escribe la MAC.",
        });
        return z.NEVER;
      }
      return hex.toLowerCase().replace(/(..)(?!$)/g, "$1:");
    }),
  serialNumber: optionalText(100),
  ip: z
    .string()
    .trim()
    .refine((value) => value === "" || z.ipv4().safeParse(value).success, "IP no válida. Ej.: 192.168.1.10")
    .transform((value) => value || null),
  status: z.enum(["in_stock", "installed", "damaged"], { error: "Elige un estado." }),
  siteId: z
    .string()
    .regex(/^(\d{1,9})?$/, "Elige un nodo.")
    .transform((value) => (value ? Number(value) : null)),
});

const DEVICE_FIELDS = ["modelId", "code", "mac", "serialNumber", "ip", "status", "siteId"] as const;
type DeviceField = (typeof DEVICE_FIELDS)[number];
export type DeviceFormState = FormState<DeviceField>;

type DeviceData = z.output<typeof DeviceSchema>;
type FieldErrors = Partial<Record<DeviceField, string[]>>;

// Dónde queda el aparato según su tipo y estado:
//  · WAN instalado    → en un nodo (siteId obligatorio)
//  · LAN/TV instalado → en un servicio; se asigna desde Servicios, aquí solo se conserva
//  · En bodega/dañado → en ningún lado
async function resolvePlacement(
  data: DeviceData,
  currentServiceId: number | null,
): Promise<{ serviceId: number | null; siteId: number | null } | { fieldErrors: FieldErrors }> {
  const model = await db.query.equipmentModels.findFirst({
    where: eq(equipmentModels.id, data.modelId),
    columns: { type: true },
  });
  if (!model) return { fieldErrors: { modelId: ["Elige un modelo."] } };

  if (data.status !== "installed") return { serviceId: null, siteId: null };

  if (model.type === "wan") {
    if (!data.siteId) return { fieldErrors: { siteId: ["Elige el nodo donde está instalado."] } };
    return { serviceId: null, siteId: data.siteId };
  }

  if (!currentServiceId) {
    return { fieldErrors: { status: ["Los equipos LAN y TV se instalan desde el servicio del cliente."] } };
  }
  return { serviceId: currentServiceId, siteId: null };
}

// Código o MAC repetidos → error debajo del campo
function duplicateErrors(err: unknown): FieldErrors | null {
  if (isUniqueViolation(err, "devices_code_unique")) return { code: ["Ya existe un equipo con ese código."] };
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

  const placement = await resolvePlacement(parsed.data, null);
  if ("fieldErrors" in placement) {
    return { error: "Revisa los campos marcados.", fieldErrors: placement.fieldErrors, values };
  }

  const { modelId, code, mac, serialNumber, ip, status } = parsed.data;
  try {
    await db.insert(devices).values({ modelId, code, mac, serialNumber, ip, status, ...placement });
  } catch (err) {
    const fieldErrors = duplicateErrors(err);
    if (fieldErrors) return { fieldErrors, values };
    throw err;
  }

  redirect("/dashboard/equipment", RedirectType.replace);
}

// id llega con .bind(null, id) desde la página de editar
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

  const current = await db.query.devices.findFirst({
    where: eq(devices.id, id),
    columns: { serviceId: true },
  });
  if (!current) return { error: "Este equipo ya no existe.", values };

  const placement = await resolvePlacement(parsed.data, current.serviceId);
  if ("fieldErrors" in placement) {
    return { error: "Revisa los campos marcados.", fieldErrors: placement.fieldErrors, values };
  }

  const { modelId, code, mac, serialNumber, ip, status } = parsed.data;
  try {
    await db
      .update(devices)
      .set({ modelId, code, mac, serialNumber, ip, status, ...placement })
      .where(eq(devices.id, id));
  } catch (err) {
    const fieldErrors = duplicateErrors(err);
    if (fieldErrors) return { fieldErrors, values };
    throw err;
  }

  redirect("/dashboard/equipment", RedirectType.replace);
}