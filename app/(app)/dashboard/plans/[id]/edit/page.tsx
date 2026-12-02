import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { db } from "@/db";
import { requireSession } from "@/lib/session";
import PlanForm from "@/components/dashboard/PlanForm";
import { updatePlan } from "../../actions";

export const metadata: Metadata = {
  title: "Editar plan",
};

type Params = Promise<{ id: string }>;

export default function EditPlanPage({ params }: { params: Params }) {
  return (
    <section className="flex flex-1 flex-col p-8">
      <Link href="/dashboard/plans" className="text-sm opacity-70 hover:underline">
        ← Planes
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">Editar plan</h1>

      <Suspense fallback={<p className="mt-6 text-sm opacity-70">Cargando plan…</p>}>
        <EditPlanForm params={params} />
      </Suspense>
    </section>
  );
}

async function EditPlanForm({ params }: { params: Params }) {
  await requireSession();

  // El id viene de la URL: si no es un número válido, 404
  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) notFound();

  const plan = await db.query.plans.findFirst({
    where: (plans, { eq }) => eq(plans.id, Number(id)),
    with: { equipment: true },
  });
  if (!plan) notFound();

  // Cantidad de un tipo de equipo (0 si el plan no lo incluye)
  const quantityOf = (type: "lan" | "tv") =>
    String(plan.equipment.find((item) => item.type === type)?.quantity ?? 0);

  // Todo como texto, igual que lo envía el formulario
  const initialValues = {
    name: plan.name,
    price: plan.price, // numeric llega como texto: "650.00"
    downloadMbps: String(plan.downloadMbps),
    uploadMbps: String(plan.uploadMbps),
    lanQuantity: quantityOf("lan"),
    tvQuantity: quantityOf("tv"),
    active: plan.active ? "on" : "",
  };

  return (
    <PlanForm
      action={updatePlan.bind(null, plan.id)}
      initialValues={initialValues}
      submitLabel="Guardar cambios"
      isEditing
    />
  );
}
