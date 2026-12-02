import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { count } from "drizzle-orm";
import { ArrowDownTrayIcon, PencilSquareIcon, PlusIcon } from "@heroicons/react/24/outline";
import { db } from "@/db";
import { plans } from "@/db/schema/plans";
import { equipmentTypeLabels, formatLempiras } from "@/lib/format";
import { exportHref, PAGE_SIZE, pageNumber, type SearchParams } from "@/lib/search";
import { requireSession } from "@/lib/session";
import Badge from "@/components/dashboard/Badge";
import DeleteButton from "@/components/dashboard/DeleteButton";
import Pagination from "@/components/dashboard/Pagination";
import { deletePlan } from "./actions";

export const metadata: Metadata = {
  title: "Planes",
};

export default function PlansPage({ searchParams }: { searchParams: SearchParams }) {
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
        <PlanList searchParams={searchParams} />
      </Suspense>
    </section>
  );
}

async function PlanList({ searchParams }: { searchParams: SearchParams }) {
  await requireSession();

  const params = await searchParams;
  const [{ total }] = await db.select({ total: count() }).from(plans);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(pageNumber(params.page), totalPages);

  // Activos primero; dentro de cada grupo, del más barato al más caro
  const rows = await db.query.plans.findMany({
    orderBy: (plans, { asc, desc }) => [desc(plans.active), asc(plans.price), asc(plans.id)],
    limit: PAGE_SIZE,
    offset: (page - 1) * PAGE_SIZE,
    with: { equipment: true },
  });

  if (rows.length === 0) {
    return <p className="mt-6 text-sm opacity-70">Todavía no hay planes registrados.</p>;
  }

  return (
    <>
      <div className="mt-6 flex justify-end">
        <a href={exportHref("plans")} className={exportLinkClass}>
          <ArrowDownTrayIcon className="size-5" aria-hidden="true" />
          Descargar Excel
        </a>
      </div>

      <div className="mt-3 overflow-x-auto rounded-lg border border-black/10 dark:border-white/10">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-nav">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Nombre</th>
              <th scope="col" className="px-4 py-3 font-semibold">Velocidad</th>
              <th scope="col" className="px-4 py-3 font-semibold">Precio</th>
              <th scope="col" className="px-4 py-3 font-semibold">Equipos incluidos</th>
              <th scope="col" className="px-4 py-3 font-semibold">Estado</th>
              <th scope="col" className="px-4 py-3 font-semibold">
                <span className="sr-only">Acciones</span>
              </th>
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
                <td className="px-4 py-3">{formatLempiras(plan.price)}</td>
                <td className="px-4 py-3">
                  {plan.equipment.length > 0
                    ? plan.equipment
                        .map((item) => `${item.quantity} ${equipmentTypeLabels[item.type]}`)
                        .join(" · ")
                    : "—"}
                </td>
                <td className="px-4 py-3">
                  <Badge tone={plan.active ? "green" : "gray"}>{plan.active ? "Activo" : "Inactivo"}</Badge>
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1">
                    <Link href={`/dashboard/plans/${plan.id}/edit`} className={iconLinkClass} title="Editar">
                      <PencilSquareIcon className="size-5" aria-hidden="true" />
                      <span className="sr-only">Editar {plan.name}</span>
                    </Link>
                    <DeleteButton
                      iconOnly
                      label="Eliminar plan"
                      action={deletePlan.bind(null, plan.id)}
                      title="Eliminar plan"
                      description={
                        <p>
                          Se eliminará el plan <strong>{plan.name}</strong>. Esta acción no se puede
                          deshacer. Solo se puede eliminar un plan que ningún contrato usa (ni
                          cancelado); si no, desactívalo desde Editar.
                        </p>
                      }
                    />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Pagination
        page={page}
        totalPages={totalPages}
        total={total}
        pageSize={PAGE_SIZE}
        basePath="/dashboard/plans"
        params={{}}
      />
    </>
  );
}

const iconLinkClass = "rounded-md p-1.5 opacity-70 hover:bg-black/10 hover:opacity-100 dark:hover:bg-white/10";
const exportLinkClass =
  "inline-flex items-center gap-1.5 rounded-md border border-black/10 px-3 py-2 text-sm font-medium hover:bg-black/10 dark:border-white/10 dark:hover:bg-white/10";
