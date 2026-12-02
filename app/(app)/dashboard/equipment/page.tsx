import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { count } from "drizzle-orm";
import {
  ArchiveBoxXMarkIcon,
  ArrowDownTrayIcon,
  PencilSquareIcon,
  PlusIcon,
} from "@heroicons/react/24/outline";
import { db } from "@/db";
import { devices, deviceStatus } from "@/db/schema/devices";
import { equipmentType } from "@/db/schema/network";
import {
  customerName,
  deviceStatusLabels,
  deviceStatusTones,
  equipmentTypeLabels,
} from "@/lib/format";
import {
  deviceFilters,
  exportHref,
  linkParams,
  PAGE_SIZE,
  pageNumber,
  type SearchParams,
} from "@/lib/search";
import { requireSession } from "@/lib/session";
import Badge from "@/components/dashboard/Badge";
import DeleteButton from "@/components/dashboard/DeleteButton";
import EquipmentTabs from "@/components/dashboard/EquipmentTabs";
import FilterSelect from "@/components/dashboard/FilterSelect";
import Pagination from "@/components/dashboard/Pagination";
import SearchBox, { SearchBoxFallback } from "@/components/dashboard/SearchBox";
import { deleteDevice, retireDevice } from "./actions";

export const metadata: Metadata = {
  title: "Equipos",
};

const SEARCH_PLACEHOLDER = "Buscar por serie, marca, modelo, MAC o IP";

export default function EquipmentPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <section className="flex flex-1 flex-col p-8">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Equipos</h1>
        <Link
          href="/dashboard/equipment/new"
          className="inline-flex items-center gap-1.5 rounded-md bg-[#005595] px-3 py-2 text-sm font-medium text-white hover:bg-[#004477]"
        >
          <PlusIcon className="size-5" aria-hidden="true" />
          Nuevo equipo
        </Link>
      </div>

      <EquipmentTabs current="devices" />

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Suspense fallback={<SearchBoxFallback placeholder={SEARCH_PLACEHOLDER} />}>
          <SearchBox placeholder={SEARCH_PLACEHOLDER} />
          <FilterSelect
            param="type"
            label="Tipo"
            options={equipmentType.enumValues.map((t) => ({ value: t, label: equipmentTypeLabels[t] }))}
          />
          <FilterSelect
            param="status"
            label="Estado"
            options={deviceStatus.enumValues.map((s) => ({ value: s, label: deviceStatusLabels[s] }))}
          />
        </Suspense>
      </div>

      <Suspense fallback={<p className="mt-6 text-sm opacity-70">Cargando equipos…</p>}>
        <DeviceList searchParams={searchParams} />
      </Suspense>
    </section>
  );
}

async function DeviceList({ searchParams }: { searchParams: SearchParams }) {
  await requireSession();

  const params = await searchParams;
  const { filters, where } = deviceFilters(params);

  const [{ total }] = await db.select({ total: count() }).from(devices).where(where);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(pageNumber(params.page), totalPages);

  const rows = await db.query.devices.findMany({
    where,
    orderBy: (devices, { desc }) => [desc(devices.id)],
    limit: PAGE_SIZE,
    offset: (page - 1) * PAGE_SIZE,
    with: {
      model: true,
      site: true,
      contract: { with: { customer: true } },
    },
  });

  if (rows.length === 0) {
    const filtered = filters.q || filters.type || filters.status;
    return (
      <p className="mt-6 text-sm opacity-70">
        {filtered ? "No se encontraron equipos con esos filtros." : "Todavía no hay equipos registrados."}
      </p>
    );
  }

  return (
    <>
      <div className="mt-6 flex justify-end">
        <a href={exportHref("equipment", filters)} className={exportLinkClass}>
          <ArrowDownTrayIcon className="size-5" aria-hidden="true" />
          Descargar Excel
        </a>
      </div>

      <div className="mt-3 overflow-x-auto rounded-lg border border-black/10 dark:border-white/10">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-nav">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Tipo</th>
              <th scope="col" className="px-4 py-3 font-semibold">Marca</th>
              <th scope="col" className="px-4 py-3 font-semibold">Modelo</th>
              <th scope="col" className="px-4 py-3 font-semibold">N.º de serie</th>
              <th scope="col" className="px-4 py-3 font-semibold">MAC</th>
              <th scope="col" className="px-4 py-3 font-semibold">IP</th>
              <th scope="col" className="px-4 py-3 font-semibold">Estado</th>
              <th scope="col" className="px-4 py-3 font-semibold">Ubicación</th>
              <th scope="col" className="px-4 py-3 font-semibold">
                <span className="sr-only">Acciones</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/10 dark:divide-white/10">
            {rows.map((device) => {
              const name = `${device.model.brand} ${device.model.model} (serie ${device.serialNumber})`;
              return (
                <tr key={device.id}>
                  <td className="px-4 py-3">{equipmentTypeLabels[device.model.type]}</td>
                  <td className="px-4 py-3">{device.model.brand}</td>
                  <td className="px-4 py-3">{device.model.model}</td>
                  <td className="px-4 py-3 font-medium">
                    <Link href={`/dashboard/equipment/${device.id}/edit`} className="hover:underline">
                      {device.serialNumber}
                    </Link>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">{device.mac ?? "—"}</td>
                  <td className="px-4 py-3">{device.ip ?? "—"}</td>
                  <td className="px-4 py-3">
                    <Badge tone={deviceStatusTones[device.status]}>
                      {deviceStatusLabels[device.status]}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    {device.site ? (
                      <Link href={`/dashboard/network/${device.site.id}`} className="hover:underline">
                        {device.site.name}
                      </Link>
                    ) : device.contract ? (
                      <Link href={`/dashboard/contracts/${device.contract.id}`} className="hover:underline">
                        N.º {device.contract.id} · {customerName(device.contract.customer)}
                      </Link>
                    ) : (
                      <span className="opacity-60">—</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <Link
                        href={`/dashboard/equipment/${device.id}/edit`}
                        title="Editar"
                        className={iconLinkClass}
                      >
                        <PencilSquareIcon className="size-5" aria-hidden="true" />
                        <span className="sr-only">Editar {name}</span>
                      </Link>
                      {/* Retirar y Eliminar: solo con el equipo en bodega */}
                      {device.status === "in_stock" && (
                        <>
                          <DeleteButton
                            iconOnly
                            icon={<ArchiveBoxXMarkIcon className="size-5" aria-hidden="true" />}
                            label="Retirar"
                            pendingLabel="Retirando…"
                            action={retireDevice.bind(null, device.id)}
                            title="Retirar equipo"
                            description={
                              <p>
                                <strong>{name}</strong> quedará como Retirado: sigue en el inventario
                                (filtro Estado), pero ya no se puede asignar.
                              </p>
                            }
                          />
                          <DeleteButton
                            iconOnly
                            label="Eliminar"
                            action={deleteDevice.bind(null, device.id)}
                            title="Eliminar equipo"
                            description={
                              <p>
                                Se borrará <strong>{name}</strong> de la base. Úsalo solo para equipos
                                creados por error; no se puede deshacer.
                              </p>
                            }
                          />
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <Pagination
        page={page}
        totalPages={totalPages}
        total={total}
        pageSize={PAGE_SIZE}
        basePath="/dashboard/equipment"
        params={linkParams(filters)}
      />
    </>
  );
}

const iconLinkClass = "rounded-md p-1.5 opacity-70 hover:bg-black/10 hover:opacity-100 dark:hover:bg-white/10";
const exportLinkClass =
  "inline-flex items-center gap-1.5 rounded-md border border-black/10 px-3 py-2 text-sm font-medium hover:bg-black/10 dark:border-white/10 dark:hover:bg-white/10";
