import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { and, count, eq, ilike, inArray, or, sql, type SQL } from "drizzle-orm";
import { PencilSquareIcon, PlusIcon } from "@heroicons/react/24/outline";
import { db } from "@/db";
import { devices } from "@/db/schema/devices";
import { equipmentModels } from "@/db/schema/network";
import {
  deviceStatusLabels,
  deviceStatusTones,
  equipmentTypeLabels,
} from "@/lib/format";
import {
  escapeLike,
  linkParams,
  oneOf,
  PAGE_SIZE,
  pageNumber,
  type SearchParams,
  searchTerm,
} from "@/lib/search";
import { requireSession } from "@/lib/session";
import Badge from "@/components/dashboard/Badge";
import EquipmentTabs from "@/components/dashboard/EquipmentTabs";
import FilterSelect from "@/components/dashboard/FilterSelect";
import Pagination from "@/components/dashboard/Pagination";
import SearchBox, { SearchBoxFallback } from "@/components/dashboard/SearchBox";

export const metadata: Metadata = {
  title: "Equipos",
};

const SEARCH_PLACEHOLDER = "Buscar por código, MAC, serie o IP";
const TYPES = ["lan", "tv", "wan"] as const;
const STATUSES = ["in_stock", "installed", "damaged"] as const;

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
            options={TYPES.map((t) => ({ value: t, label: equipmentTypeLabels[t] }))}
          />
          <FilterSelect
            param="status"
            label="Estado"
            options={STATUSES.map((s) => ({ value: s, label: deviceStatusLabels[s] }))}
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
  const q = searchTerm(params.q);
  const type = oneOf(TYPES, params.type);
  const status = oneOf(STATUSES, params.status);

  const where = and(
    searchFilter(q),
    // El tipo está en el modelo: aparatos cuyo modelo es de ese tipo
    type
      ? inArray(
          devices.modelId,
          db.select({ id: equipmentModels.id }).from(equipmentModels).where(eq(equipmentModels.type, type)),
        )
      : undefined,
    status ? eq(devices.status, status) : undefined,
  );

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
      service: { with: { customer: true } },
    },
  });

  if (rows.length === 0) {
    const filtered = q || type || status;
    return (
      <p className="mt-6 text-sm opacity-70">
        {filtered ? "No se encontraron equipos con esos filtros." : "Todavía no hay equipos registrados."}
      </p>
    );
  }

  return (
    <>
      <div className="mt-6 overflow-x-auto rounded-lg border border-black/10 dark:border-white/10">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-nav">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Código</th>
              <th scope="col" className="px-4 py-3 font-semibold">Modelo</th>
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
            {rows.map((device) => (
              <tr key={device.id}>
                <td className="px-4 py-3 font-medium">
                  <Link href={`/dashboard/equipment/${device.id}/edit`} className="hover:underline">
                    {device.code}
                  </Link>
                </td>
                <td className="px-4 py-3">
                  {device.model.brand} {device.model.model}
                  <span className="ml-1 opacity-60">· {equipmentTypeLabels[device.model.type]}</span>
                </td>
                <td className="px-4 py-3 font-mono text-xs">{device.mac}</td>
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
                  ) : device.service ? (
                    <Link href={`/dashboard/customers/${device.service.customer.id}`} className="hover:underline">
                      {device.service.customer.firstName} {device.service.customer.lastName}
                    </Link>
                  ) : (
                    <span className="opacity-60">—</span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end">
                    <Link
                      href={`/dashboard/equipment/${device.id}/edit`}
                      title="Editar"
                      className="rounded-md p-1.5 opacity-70 hover:bg-black/10 hover:opacity-100 dark:hover:bg-white/10"
                    >
                      <PencilSquareIcon className="size-5" aria-hidden="true" />
                      <span className="sr-only">Editar {device.code}</span>
                    </Link>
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
        basePath="/dashboard/equipment"
        params={linkParams({ q, type, status })}
      />
    </>
  );
}

// Búsqueda: código o serie (texto), MAC (sin importar separadores) o IP (empieza con…)
function searchFilter(term: string): SQL | undefined {
  if (!term) return undefined;

  const pattern = `%${escapeLike(term)}%`;
  const conditions: (SQL | undefined)[] = [
    ilike(devices.code, pattern),
    ilike(devices.serialNumber, pattern),
  ];

  const hex = term.replace(/[\s:.-]/g, "").toLowerCase();
  if (/^[0-9a-f]{4,12}$/.test(hex)) {
    conditions.push(sql`replace(${devices.mac}::text, ':', '') LIKE ${`%${hex}%`}`);
  }

  if (/^[\d.]+$/.test(term)) {
    conditions.push(sql`host(${devices.ip}) LIKE ${`${term}%`}`);
  }

  return or(...conditions);
}