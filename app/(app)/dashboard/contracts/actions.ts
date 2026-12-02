"use server";

import { and, count, eq, inArray, ne } from "drizzle-orm";
import { refresh } from "next/cache";
import { redirect, RedirectType } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { contracts } from "@/db/schema/contracts";
import { addresses } from "@/db/schema/customers";
import { devices } from "@/db/schema/devices";
import { plans } from "@/db/schema/plans";
import { type FormState, isUniqueViolation, readFields } from "@/lib/form-utils";
import { requireSession } from "@/lib/session";

// =================== Contrato (página propia) ===================

const id = (message: string) => z.string().regex(/^\d{1,9}$/, message).transform(Number);

const ContractSchema = z.object({
  addressId: id("Elige la dirección."),
  planId: id("Elige el plan."),
  // Texto: la columna numeric(10,2) lo recibe así
  price: z.string().trim().regex(/^\d{1,8}(\.\d{1,2})?$/, "Escribe el precio, ej. 650 o 650.50."),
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
});

// Al crear: los equipos del plan (LAN/TV en bodega), al menos uno.
// Llegan juntos en un solo campo: "12,15" (lo arma ContractForm).
const NewContractSchema = ContractSchema.extend({
  deviceIds: z
    .string()
    .transform((value) => value.split(",").filter(Boolean))
    .refine((ids) => ids.length > 0, "Elige al menos un equipo LAN o TV.")
    .refine((ids) => ids.every((value) => /^\d{1,9}$/.test(value)), "Elige los equipos de la lista.")
    .refine((ids) => new Set(ids).size === ids.length, "Elegiste el mismo equipo dos veces.")
    .transform((ids) => ids.map(Number)),
});

// Al editar: solo Activo o Suspendido (para cancelar está el botón Cancelar)
const EditContractSchema = ContractSchema.extend({
  status: z.enum(["active", "suspended"], { error: "Elige un estado." }),
});

const FIELDS = ["addressId", "planId", "price", "siteId", "ip", "installedAt", "deviceIds", "status"] as const;
type Field = (typeof FIELDS)[number];
type FieldErrors = Partial<Record<Field, string[]>>;

export type ContractFormState = FormState<Field>;

const IP_TAKEN = { ip: ["Esa IP ya la usa otro contrato vigente."] };
const DEVICE_TAKEN = { deviceId: ["Ese equipo ya no está disponible en bodega."] };
const DEVICES_TAKEN = { deviceIds: ["Uno de los equipos ya no está disponible en bodega. Elige otro."] };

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
  if (!plan.active && plan.id !== currentPlanId) return { planId: ["Ese plan ya no está disponible."] };
  return null;
}

// Equipos LAN/TV que están en bodega (los WAN van en los nodos; los retirados no se asignan)
async function areAssignable(deviceIds: number[]) {
  const found = await db.query.devices.findMany({
    where: inArray(devices.id, deviceIds),
    columns: { status: true },
    with: { model: { columns: { type: true } } },
  });
  return (
    found.length === deviceIds.length &&
    found.every((device) => device.status === "in_stock" && device.model.type !== "wan")
  );
}

// Se lanza dentro de la transacción si un equipo lo tomó otro contrato mientras tanto
class DeviceTakenError extends Error {}

// customerId llega con .bind(null, customerId) desde "Nuevo contrato" de la ficha del cliente
export async function createContract(
  customerId: number,
  _prev: ContractFormState,
  formData: FormData,
): Promise<ContractFormState> {
  await requireSession();

  const values = readFields(formData, FIELDS);
  const parsed = NewContractSchema.safeParse(values);
  if (!parsed.success) {
    return {
      error: "Revisa los campos marcados.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
      values,
    };
  }

  const { deviceIds, ...data } = parsed.data;

  const refErrors = await checkReferences(customerId, data.addressId, data.planId, null);
  if (refErrors) return { error: "Revisa los campos marcados.", fieldErrors: refErrors, values };
  if (!(await areAssignable(deviceIds))) return { fieldErrors: DEVICES_TAKEN, values };

  let contractId: number;
  try {
    // Contrato y sus equipos van juntos: si falla uno, no se guarda nada
    contractId = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(contracts)
        .values({ customerId, ...data, status: "active" })
        .returning({ id: contracts.id });

      const assigned = await tx
        .update(devices)
        .set({ status: "installed", contractId: created.id, siteId: null })
        .where(and(inArray(devices.id, deviceIds), eq(devices.status, "in_stock")))
        .returning({ id: devices.id });
      if (assigned.length !== deviceIds.length) throw new DeviceTakenError();

      return created.id;
    });
  } catch (err) {
    if (err instanceof DeviceTakenError) return { fieldErrors: DEVICES_TAKEN, values };
    if (isUniqueViolation(err, "contracts_ip_unique")) return { fieldErrors: IP_TAKEN, values };
    throw err;
  }

  redirect(`/dashboard/contracts/${contractId}`, RedirectType.replace);
}

// id llega con .bind(null, id) desde la página de editar
export async function updateContract(
  contractId: number,
  _prev: ContractFormState,
  formData: FormData,
): Promise<ContractFormState> {
  await requireSession();

  const values = readFields(formData, FIELDS);
  const parsed = EditContractSchema.safeParse(values);
  if (!parsed.success) {
    return {
      error: "Revisa los campos marcados.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
      values,
    };
  }

  const current = await db.query.contracts.findFirst({
    where: eq(contracts.id, contractId),
    columns: { customerId: true, planId: true, status: true },
  });
  if (!current) return { error: "Este contrato ya no existe.", values };
  if (current.status === "cancelled") return { error: "Un contrato cancelado no se puede editar.", values };

  const data = parsed.data;
  const refErrors = await checkReferences(current.customerId, data.addressId, data.planId, current.planId);
  if (refErrors) return { error: "Revisa los campos marcados.", fieldErrors: refErrors, values };

  try {
    await db.update(contracts).set(data).where(eq(contracts.id, contractId));
  } catch (err) {
    if (isUniqueViolation(err, "contracts_ip_unique")) return { fieldErrors: IP_TAKEN, values };
    throw err;
  }

  redirect(`/dashboard/contracts/${contractId}`, RedirectType.replace);
}

// Botón Cancelar (lista, ficha del contrato y ficha del cliente). Es final: no se reactiva.
// Los equipos vuelven a bodega y la IP queda libre (el índice único ignora los cancelados).
export async function cancelContract(contractId: number): Promise<{ error?: string }> {
  await requireSession();

  await db.transaction(async (tx) => {
    const cancelled = await tx
      .update(contracts)
      .set({ status: "cancelled" })
      .where(and(eq(contracts.id, contractId), ne(contracts.status, "cancelled")))
      .returning({ id: contracts.id });
    if (cancelled.length === 0) return; // ya estaba cancelado

    await tx
      .update(devices)
      .set({ status: "in_stock", contractId: null })
      .where(eq(devices.contractId, contractId));
  });

  refresh();
  return {};
}

// =================== Equipos del contrato (modal) ===================

const AssignSchema = z.object({ deviceId: id("Elige un equipo.") });

type AssignState = FormState<"deviceId">;

// Asigna un LAN/TV que está en bodega → queda "Instalado" en este contrato
export async function assignDevice(
  contractId: number,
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

  const contract = await db.query.contracts.findFirst({
    where: eq(contracts.id, contractId),
    columns: { status: true },
  });
  if (!contract) return { error: "Este contrato ya no existe.", values };
  if (contract.status === "cancelled") {
    return { error: "No se pueden asignar equipos a un contrato cancelado.", values };
  }
  if (!(await areAssignable([parsed.data.deviceId]))) return { fieldErrors: DEVICE_TAKEN, values };

  await db
    .update(devices)
    .set({ status: "installed", contractId, siteId: null })
    .where(and(eq(devices.id, parsed.data.deviceId), eq(devices.status, "in_stock")));

  refresh();
  return { ok: true };
}

// Quita un equipo del contrato: vuelve a bodega (está bueno) o queda retirado (dañado).
// Un contrato vigente no se queda sin equipos: para cambiarlo, primero se asigna el nuevo.
export async function removeDevice(
  deviceId: number,
  to: "in_stock" | "retired",
): Promise<{ error?: string }> {
  await requireSession();
  const status = to === "retired" ? "retired" : "in_stock";

  const device = await db.query.devices.findFirst({
    where: eq(devices.id, deviceId),
    columns: { contractId: true },
  });
  if (!device?.contractId) return {};

  const [[{ total }], contract] = await Promise.all([
    db.select({ total: count() }).from(devices).where(eq(devices.contractId, device.contractId)),
    db.query.contracts.findFirst({ where: eq(contracts.id, device.contractId), columns: { status: true } }),
  ]);
  if (contract?.status !== "cancelled" && total <= 1) {
    return { error: "Es el único equipo del contrato. Asigna primero el nuevo y luego quita este." };
  }

  await db
    .update(devices)
    .set({ status, contractId: null })
    .where(eq(devices.id, deviceId));

  refresh();
  return {};
}
