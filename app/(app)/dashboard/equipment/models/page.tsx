import type { Metadata } from "next";
import { Suspense } from "react";
import { count } from "drizzle-orm";
import { PencilSquareIcon, PlusIcon } from "@heroicons/react/24/outline";
import { db } from "@/db";
import { devices } from "@/db/schema/devices";
import { equipmentModels } from "@/db/schema/network";
import { equipmentTypeLabels } from "@/lib/format";
import { PAGE_SIZE, pageNumber, type SearchParams } from "@/lib/search";
import { requireSession } from "@/lib/session";
import DeleteButton from "@/components/dashboard/DeleteButton";
import EquipmentModelDialog from "@/components/dashboard/EquipmentModelDialog";
import EquipmentTabs from "@/components/dashboard/EquipmentTabs";
import Pagination from "@/components/dashboard/Pagination";
import { createModel, deleteModel, updateModel } from "../actions";

export const metadata: Metadata = {
  title: "Modelos de equipo",
};

export default function EquipmentModelsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <section className="flex flex-1 flex-col p-8">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Equipos</h1>
        <EquipmentModelDialog
          action={createModel}
          initialValues={{}}
          title="Nuevo modelo"
          trigger={
            <>
              <PlusIcon className="size-5" aria-hidden="true" />
              Nuevo modelo
            </>
          }
          triggerClassName="inline-flex items-center gap-1.5 rounded-md bg-[#005595] px-3 py-2 text-sm font-medium text-white hover:bg-[#004477]"
        />
      </div>

      <EquipmentTabs current="models" />

      <Suspense fallback={<p className="mt-6 text-sm opacity-70">Cargando modelos…</p>}>
        <ModelList searchParams={searchParams} />
      </Suspense>
    </section>
  );
}

async function ModelList({ searchParams }: { searchParams: SearchParams }) {
  await requireSession();

  const params = await searchParams;
  const [{ total }] = await db.select({ total: count() }).from(equipmentModels);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(pageNumber(params.page), totalPages);

  // Modelos (LAN, TV, WAN; luego marca y modelo) y cuántos aparatos tiene cada uno
  const [rows, deviceCounts] = await Promise.all([
    db.query.equipmentModels.findMany({
      orderBy: (models, { asc }) => [asc(models.type), asc(models.brand), asc(models.model)],
      limit: PAGE_SIZE,
      offset: (page - 1) * PAGE_SIZE,
    }),
    db.select({ modelId: devices.modelId, total: count() }).from(devices).groupBy(devices.modelId),
  ]);

  if (rows.length === 0) {
    return <p className="mt-6 text-sm opacity-70">Todavía no hay modelos registrados.</p>;
  }

  const devicesByModel = new Map(deviceCounts.map((row) => [row.modelId, row.total]));

  return (
    <>
      <div className="mt-6 overflow-x-auto rounded-lg border border-black/10 dark:border-white/10">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-nav">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Tipo</th>
              <th scope="col" className="px-4 py-3 font-semibold">Marca</th>
              <th scope="col" className="px-4 py-3 font-semibold">Modelo</th>
              <th scope="col" className="px-4 py-3 font-semibold">Aparatos</th>
              <th scope="col" className="px-4 py-3 font-semibold">
                <span className="sr-only">Acciones</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/10 dark:divide-white/10">
            {rows.map((model) => (
              <tr key={model.id}>
                <td className="px-4 py-3">{equipmentTypeLabels[model.type]}</td>
                <td className="px-4 py-3 font-medium">{model.brand}</td>
                <td className="px-4 py-3">{model.model}</td>
                <td className="px-4 py-3">{devicesByModel.get(model.id) ?? 0}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-1">
                    <EquipmentModelDialog
                      action={updateModel.bind(null, model.id)}
                      initialValues={{ type: model.type, brand: model.brand, model: model.model }}
                      title="Editar modelo"
                      trigger={
                        <>
                          <PencilSquareIcon className="size-5" aria-hidden="true" />
                          <span className="sr-only">Editar {model.brand} {model.model}</span>
                        </>
                      }
                      triggerClassName="rounded-md p-1.5 opacity-70 hover:bg-black/10 hover:opacity-100 dark:hover:bg-white/10"
                    />
                    <DeleteButton
                      iconOnly
                      label="Eliminar modelo"
                      action={deleteModel.bind(null, model.id)}
                      title="Eliminar modelo"
                      description={
                        <p>
                          Se eliminará el modelo <strong>{model.brand} {model.model}</strong>. Solo se
                          puede eliminar un modelo sin aparatos registrados.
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
        basePath="/dashboard/equipment/models"
        params={{}}
      />
    </>
  );
}
