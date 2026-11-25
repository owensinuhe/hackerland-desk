import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { PlusIcon } from "@heroicons/react/24/outline";
import { db } from "@/db";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Planes",
};

export default function PlansPage() {
  return (
    <section className="flex flex-1 flex-col p-8">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Planes</h1>
        <Link
          href="/dashboard/plans/new"
          className="inline-flex items-center gap-1.5 rounded-md bg-[#005595] px-3 py-2 text-sm font-medium text-white hover:bg-[#004477]"
        >
          <PlusIcon className="size-5" aria-hidden="true" />
          Nuevo plan
        </Link>
      </div>

      <Suspense fallback={<p className="mt-6 text-sm opacity-70">Cargando planes…</p>}>
        <PlanList />
      </Suspense>
    </section>
  );
}

// Nombre visible de cada tipo de equipo
const equipmentLabels = { lan: "LAN", tv: "TV", wan: "WAN" } as const;

// Lempiras: "650.00" → "L 650.00"
const lempiras = new Intl.NumberFormat("es-HN", { style: "currency", currency: "HNL" });

async function PlanList() {
  await requireSession();

  // Activos primero; dentro de cada grupo, del más barato al más caro
  const rows = await db.query.plans.findMany({
    orderBy: (plans, { asc, desc }) => [desc(plans.active), asc(plans.price)],
    with: { equipment: true },
  });

  if (rows.length === 0) {
    return <p className="mt-6 text-sm opacity-70">Todavía no hay planes registrados.</p>;
  }

  return (
    <div className="mt-6 overflow-x-auto rounded-lg border border-black/10 dark:border-white/10">
      <table className="min-w-full text-left text-sm">
        <thead className="bg-nav">
          <tr>
            <th scope="col" className="px-4 py-3 font-semibold">Nombre</th>
            <th scope="col" className="px-4 py-3 font-semibold">Velocidad</th>
            <th scope="col" className="px-4 py-3 font-semibold">Precio</th>
            <th scope="col" className="px-4 py-3 font-semibold">Equipos incluidos</th>
            <th scope="col" className="px-4 py-3 font-semibold">Estado</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-black/10 dark:divide-white/10">
          {rows.map((plan) => (
            <tr key={plan.id}>
              <td className="px-4 py-3 font-medium">
                <Link href={`/dashboard/plans/${plan.id}/edit`} className="hover:underline">
                  {plan.name}
                </Link>
              </td>
              <td className="px-4 py-3">
                ↓ {plan.downloadMbps} / ↑ {plan.uploadMbps} Mbps
              </td>
              <td className="px-4 py-3">{lempiras.format(Number(plan.price))}</td>
              <td className="px-4 py-3">
                {plan.equipment.length > 0
                  ? plan.equipment
                      .map((item) => `${item.quantity} ${equipmentLabels[item.type]}`)
                      .join(" · ")
                  : "—"}
              </td>
              <td className="px-4 py-3">
                {plan.active ? (
                  <span className="rounded-full bg-green-500/15 px-2 py-0.5 text-xs font-medium text-green-700 dark:text-green-400">
                    Activo
                  </span>
                ) : (
                  <span className="rounded-full bg-black/10 px-2 py-0.5 text-xs font-medium opacity-70 dark:bg-white/10">
                    Inactivo
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}