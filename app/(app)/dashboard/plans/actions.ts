"use server";

import { eq } from "drizzle-orm";
import { redirect, RedirectType } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { planEquipment, plans } from "@/db/schema/plans";
import { type FormState, isUniqueViolation, readFields } from "@/lib/form-utils";
import { requireSession } from "@/lib/session";

// Velocidad: entero mayor que 0 (Mbps)
const mbps = z
  .string()
  .trim()
  .regex(/^[1-9]\d{0,4}$/, "Escribe un número entero mayor que 0.")
  .transform(Number);

// Cantidad de equipos incluidos: 0 a 99
const quantity = z
  .string()
  .trim()
  .regex(/^\d{1,2}$/, "Escribe un número de 0 a 99.")
  .transform(Number);

const PlanSchema = z.object({
  name: z.string().trim().min(1, "Escribe el nombre del plan.").max(100, "Máximo 100 caracteres."),
  // Se guarda como texto: la columna numeric(10,2) lo recibe así
  price: z.string().trim().regex(/^\d{1,8}(\.\d{1,2})?$/, "Escribe el precio, ej. 650 o 650.50."),
  downloadMbps: mbps,
  uploadMbps: mbps,
  lanQuantity: quantity,
  tvQuantity: quantity,
  active: z.string().transform((value) => value === "on"), // checkbox marcado = "on"
});

const FIELDS = [
  "name", "price", "downloadMbps", "uploadMbps", "lanQuantity", "tvQuantity", "active",
] as const;
type Field = (typeof FIELDS)[number];

export type PlanFormState = FormState<Field>;

export async function createPlan(
  _prev: PlanFormState,
  formData: FormData,
): Promise<PlanFormState> {
  await requireSession();

  const values = readFields(formData, FIELDS);
  const parsed = PlanSchema.safeParse(values);
  if (!parsed.success) {
    return {
      error: "Revisa los campos marcados.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
      values,
    };
  }

  const { lanQuantity, tvQuantity, ...plan } = parsed.data;

  try {
    // Plan y sus equipos se guardan juntos: si falla uno, no se guarda ninguno
    await db.transaction(async (tx) => {
      const [created] = await tx.insert(plans).values(plan).returning({ id: plans.id });

      const rows = equipmentRows(created.id, lanQuantity, tvQuantity);
      if (rows.length > 0) await tx.insert(planEquipment).values(rows);
    });
  } catch (err) {
    if (isUniqueViolation(err, "plans_name_unique")) {
      return { fieldErrors: { name: ["Ya existe un plan con ese nombre."] }, values };
    }
    throw err;
  }

  redirect("/dashboard/plans", RedirectType.replace);
}

// id llega con .bind(null, id) desde la página de editar
export async function updatePlan(
  id: number,
  _prev: PlanFormState,
  formData: FormData,
): Promise<PlanFormState> {
  await requireSession();

  const values = readFields(formData, FIELDS);
  const parsed = PlanSchema.safeParse(values);
  if (!parsed.success) {
    return {
      error: "Revisa los campos marcados.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
      values,
    };
  }

  const { lanQuantity, tvQuantity, ...plan } = parsed.data;

  let found = false;
  try {
    found = await db.transaction(async (tx) => {
      const updated = await tx
        .update(plans)
        .set(plan)
        .where(eq(plans.id, id))
        .returning({ id: plans.id });
      if (updated.length === 0) return false; // alguien lo borró o el id no existe

      // Equipos: se borran los anteriores y se guardan los nuevos
      await tx.delete(planEquipment).where(eq(planEquipment.planId, id));
      const rows = equipmentRows(id, lanQuantity, tvQuantity);
      if (rows.length > 0) await tx.insert(planEquipment).values(rows);
      return true;
    });
  } catch (err) {
    if (isUniqueViolation(err, "plans_name_unique")) {
      return { fieldErrors: { name: ["Ya existe un plan con ese nombre."] }, values };
    }
    throw err;
  }

  if (!found) return { error: "Este plan ya no existe.", values };

  redirect("/dashboard/plans", RedirectType.replace);
}

// Filas de plan_equipment: solo los tipos con cantidad mayor que 0 (WAN no va en planes)
function equipmentRows(planId: number, lan: number, tv: number) {
  return [
    { planId, type: "lan" as const, quantity: lan },
    { planId, type: "tv" as const, quantity: tv },
  ].filter((row) => row.quantity > 0);
}