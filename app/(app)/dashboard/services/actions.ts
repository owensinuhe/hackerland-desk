"use server";

import { and, eq, isNotNull } from "drizzle-orm";
import { refresh } from "next/cache";
import { redirect, RedirectType } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { addresses } from "@/db/schema/customers";
import { devices } from "@/db/schema/devices";
import { plans } from "@/db/schema/plans";
import { services } from "@/db/schema/services";
import { type FormState, isUniqueViolation, readFields } from "@/lib/form-utils";
import { requireSession } from "@/lib/session";

// =================== Servicio (página propia) ===================

const ServiceSchema = z.object({
  addressId: z.string().regex(/^\d{1,9}$/, "Elige la dirección.").transform(Number),
  planId: z.string().regex(/^\d{1,9}$/, "Elige el plan.").transform(Number),
  // Texto: la columna numeric(10,2) lo recibe así
  agreedPrice: z.string().trim().regex(/^\d{1,8}(\.\d{1,2})?$/, "Escribe el precio, ej. 650 o 650.50."),
  siteId: z
    .string()
    .regex(/^(\d{1,9})?$/, "Elige un nodo.")
    .transform((value) => (value ? Number(value) : null)),
  ip: z
    .string()
    .trim()
    .refine((value) => value === "" || z.ipv4().safeParse(value).success, "IP no válida. Ej.: 10.10.1.25")
    .transform((value) => value || null),
  installedAt: z
    .string()
    .regex(/^(\d{4}-\d{2}-\d{2})?$/, "Fecha no válida.")
    .transform((value) => value || null),
  status: z.enum(["active", "suspended", "cancelled"], { error: "Elige un estado." }),
});

const FIELDS = ["addressId", "planId", "agreedPrice", "siteId", "ip", "installedAt", "status"] as const;
type Field = (typeof FIELDS)[number];
type FieldErrors = Partial<Record<Field, string[]>>;

export type ServiceFormState = FormState<Field>;

const IP_TAKEN = { ip: ["Esa IP ya la usa otro servicio vigente."] };

// La dirección tiene que ser de ese cliente y el plan tiene que estar activo
// (al editar se permite conservar el plan actual aunque ya no se ofrezca)
async function checkReferences(
  customerId: number,
  addressId: number,
  planId: number,
  currentPlanId: number | null,
): Promise<FieldErrors | null> {
  const [address, plan] = await Promise.all([
    db.query.addresses.findFirst({
      where: and(eq(addresses.id, addressId), eq(addresses.customerId, customerId)),
      columns: { id: true },
    }),
    db.query.plans.findFirst({ where: eq(plans.id, planId), columns: { id: true, active: true } }),
  ]);
  if (!address) return { addressId: ["Elige una dirección de este cliente."] };
  if (!plan) return { planId: ["Elige el plan."] };
  if (!plan.active && plan.id !== currentPlanId) return { planId: ["Ese plan ya no se ofrece."] };
  return null;
}

// customerId llega con .bind(null, customerId) desde "Nuevo servicio" del cliente
export async function createService(
  customerId: number,
  _prev: ServiceFormState,
  formData: FormData,
): Promise<ServiceFormState> {
  await requireSession();

  const values = readFields(formData, FIELDS);
  const parsed = ServiceSchema.safeParse(values);
  if (!parsed.success) {
    return {
      error: "Revisa los campos marcados.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
      values,
    };
  }

  const { addressId, planId, agreedPrice, siteId, ip, installedAt } = parsed.data;

  const refErrors = await checkReferences(customerId, addressId, planId, null);
  if (refErrors) return { error: "Revisa los campos marcados.", fieldErrors: refErrors, values };

  let serviceId: number;
  try {
    const [created] = await db
      .insert(services)
      .values({ customerId, addressId, planId, agreedPrice, siteId, ip, installedAt, status: "active" })
      .returning({ id: services.id });
    serviceId = created.id;
  } catch (err) {
    if (isUniqueViolation(err, "services_ip_unique")) return { fieldErrors: IP_TAKEN, values };
    throw err;
  }

  redirect(`/dashboard/services/${serviceId}`, RedirectType.replace);
}

// id llega con .bind(null, id) desde la página de editar
export async function updateService(
  id: number,
  _prev: ServiceFormState,
  formData: FormData,
): Promise<ServiceFormState> {
  await requireSession();

  const values = readFields(formData, FIELDS);
  const parsed = ServiceSchema.safeParse(values);
  if (!parsed.success) {
    return {
      error: "Revisa los campos marcados.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
      values,
    };
  }

  const current = await db.query.services.findFirst({
    where: eq(services.id, id),
    columns: { customerId: true, planId: true, status: true },
  });
  if (!current) return { error: "Este servicio ya no existe.", values };

  const data = parsed.data;
  const refErrors = await checkReferences(current.customerId, data.addressId, data.planId, current.planId);
  if (refErrors) return { error: "Revisa los campos marcados.", fieldErrors: refErrors, values };

  try {
    await db.transaction(async (tx) => {
      await tx.update(services).set(data).where(eq(services.id, id));

      // Al cancelar, los equipos del cliente vuelven a bodega
      if (data.status === "cancelled" && current.status !== "cancelled") {
        await tx
          .update(devices)
          .set({ status: "in_stock", serviceId: null })
          .where(eq(devices.serviceId, id));
      }
    });
  } catch (err) {
    // Ej.: reactivar un servicio cancelado cuya IP ya tomó otro
    if (isUniqueViolation(err, "services_ip_unique")) return { fieldErrors: IP_TAKEN, values };
    throw err;
  }

  redirect(`/dashboard/services/${id}`, RedirectType.replace);
}

// =================== Equipos del servicio (modal) ===================

const AssignSchema = z.object({
  deviceId: z.string().regex(/^\d{1,9}$/, "Elige un equipo.").transform(Number),
});

export type AssignDeviceState = FormState<"deviceId">;

// Asigna un LAN/TV que está en bodega → queda "Instalado" en este servicio
export async function assignDevice(
  serviceId: number,
  _prev: AssignDeviceState,
  formData: FormData,
): Promise<AssignDeviceState> {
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

  const service = await db.query.services.findFirst({
    where: eq(services.id, serviceId),
    columns: { status: true },
  });
  if (!service) return { error: "Este servicio ya no existe.", values };
  if (service.status === "cancelled") {
    return { error: "No se pueden asignar equipos a un servicio cancelado.", values };
  }

  const device = await db.query.devices.findFirst({
    where: eq(devices.id, parsed.data.deviceId),
    columns: { status: true },
    with: { model: { columns: { type: true } } },
  });
  if (!device || device.status !== "in_stock" || device.model.type === "wan") {
    return { fieldErrors: { deviceId: ["Ese equipo ya no está disponible en bodega."] }, values };
  }

  await db
    .update(devices)
    .set({ status: "installed", serviceId, siteId: null })
    .where(and(eq(devices.id, parsed.data.deviceId), eq(devices.status, "in_stock")));

  refresh();
  return { ok: true };
}

// Retira un equipo del servicio → vuelve a bodega
export async function removeDevice(deviceId: number): Promise<{ error?: string }> {
  await requireSession();

  await db
    .update(devices)
    .set({ status: "in_stock", serviceId: null })
    .where(and(eq(devices.id, deviceId), isNotNull(devices.serviceId)));

  refresh();
  return {};
}