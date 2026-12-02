"use server";

import { and, eq, inArray } from "drizzle-orm";
import { refresh } from "next/cache";
import { redirect, RedirectType } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { contracts } from "@/db/schema/contracts";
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

const PlanSchema = z
  .object({
    name: z.string().trim().min(1, "Escribe el nombre del plan.").max(100, "Máximo 100 caracteres."),
    // Se guarda como texto: la columna numeric(10,2) lo recibe así
    price: z.string().trim().regex(/^\d{1,8}(\.\d{1,2})?$/, "Escribe el precio, ej. 650 o 650.50."),
    downloadMbps: mbps,
    uploadMbps: mbps,
    lanQuantity: quantity,
    tvQuantity: quantity,
    active: z.string().transform((value) => value === "on"), // checkbox marcado = "on"
  })
  .refine((plan) => plan.lanQuantity + plan.tvQuantity > 0, {
    message: "El plan debe incluir al menos un equipo LAN o TV.",
    path: ["lanQuantity"],
  });

const FIELDS = [
  "name", "price", "downloadMbps", "uploadMbps", "lanQuantity", "tvQuantity", "active",
] as const;
type Field = (typeof FIELDS)[number];

export type PlanFormState = FormState<Field>;

const NAME_TAKEN = { name: ["Ya existe un plan con ese nombre."] };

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

  // Todo plan nace activo (la casilla solo aparece al editar)
  const { lanQuantity, tvQuantity, ...plan } = { ...parsed.data, active: true };

  try {
    // Plan y sus equipos se guardan juntos: si falla uno, no se guarda ninguno
    await db.transaction(async (tx) => {
      const [created] = await tx.insert(plans).values(plan).returning({ id: plans.id });

      const rows = equipmentRows(created.id, lanQuantity, tvQuantity);
      if (rows.length > 0) await tx.insert(planEquipment).values(rows);
    });
  } catch (err) {
    if (isUniqueViolation(err, "plans_name_unique")) return { fieldErrors: NAME_TAKEN, values };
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
      // Precio anterior (FOR UPDATE: nadie más lo cambia mientras tanto)
      const [current] = await tx
        .select({ price: plans.price })
        .from(plans)
        .where(eq(plans.id, id))
        .for("update");
      if (!current) return false; // alguien lo borró o el id no existe

      await tx.update(plans).set(plan).where(eq(plans.id, id));

      // Equipos: se borran los anteriores y se guardan los nuevos
      await tx.delete(planEquipment).where(eq(planEquipment.planId, id));
      const rows = equipmentRows(id, lanQuantity, tvQuantity);
      if (rows.length > 0) await tx.insert(planEquipment).values(rows);

      // Cambió el precio: los contratos vigentes que tenían el precio anterior del plan
      // toman el nuevo. Los de precio especial (distinto al del plan) no cambian.
      if (Number(current.price) !== Number(plan.price)) {
        await tx
          .update(contracts)
          .set({ price: plan.price })
          .where(
            and(
              eq(contracts.planId, id),
              inArray(contracts.status, ["active", "suspended"]),
              eq(contracts.price, current.price),
            ),
          );
      }
      return true;
    });
  } catch (err) {
    if (isUniqueViolation(err, "plans_name_unique")) return { fieldErrors: NAME_TAKEN, values };
    throw err;
  }

  if (!found) return { error: "Este plan ya no existe.", values };

  redirect("/dashboard/plans", RedirectType.replace);
}

// Solo si ningún contrato lo usa (ni cancelado). Sus equipos se borran solos ("cascade").
export async function deletePlan(id: number): Promise<{ error?: string }> {
  await requireSession();

  const contract = await db.query.contracts.findFirst({
    where: eq(contracts.planId, id),
    columns: { id: true },
  });
  if (contract) {
    return {
      error: "No se puede eliminar: hay contratos con este plan (aunque estén cancelados). Puedes desactivarlo.",
    };
  }

  await db.delete(plans).where(eq(plans.id, id));
  refresh();
  return {};
}

// Filas de plan_equipment: solo los tipos con cantidad mayor que 0 (WAN no va en planes)
function equipmentRows(planId: number, lan: number, tv: number) {
  return [
    { planId, type: "lan" as const, quantity: lan },
    { planId, type: "tv" as const, quantity: tv },
  ].filter((row) => row.quantity > 0);
}
