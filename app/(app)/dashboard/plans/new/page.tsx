import type { Metadata } from "next";
import Link from "next/link";
import PlanForm from "@/components/dashboard/PlanForm";
import { createPlan } from "../actions";

export const metadata: Metadata = {
  title: "Nuevo plan",
};

// Valores con los que abre el formulario vacío
const defaultValues = {
  lanQuantity: "1",
  tvQuantity: "0",
  active: "on",
};

export default function NewPlanPage() {
  return (
    <section className="flex flex-1 flex-col p-8">
      <Link href="/dashboard/plans" className="text-sm opacity-70 hover:underline">
        ← Planes
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">Nuevo plan</h1>

      <PlanForm action={createPlan} initialValues={defaultValues} submitLabel="Guardar plan" />
    </section>
  );
}