import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { count, ne } from "drizzle-orm";
import {
  ArrowDownTrayIcon,
  EyeIcon,
  MapPinIcon,
  PencilSquareIcon,
  PlusIcon,
} from "@heroicons/react/24/outline";
import { db } from "@/db";
import { contracts } from "@/db/schema/contracts";
import { sites } from "@/db/schema/network";
import { mapsUrl } from "@/lib/coordinates";
import { exportHref, PAGE_SIZE, pageNumber, type SearchParams } from "@/lib/search";
import { requireSession } from "@/lib/session";
import DeleteButton from "@/components/dashboard/DeleteButton";
import Pagination from "@/components/dashboard/Pagination";
import { deleteSite } from "./actions";

export const metadata: Metadata = {
  title: "Red / Nodos",
};

export default function NetworkPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <section className="flex flex-1 flex-col p-8">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Red / Nodos</h1>
        <Link
          href="/dashboard/network/new"
          className="inline-flex items-center gap-1.5 rounded-md bg-[#005595] px-3 py-2 text-sm font-medium text-white hover:bg-[#004477]"
        >
          <PlusIcon className="size-5" aria-hidden="true" />
          Nuevo nodo
        </Link>
      </div>

      <Suspense fallback={<p className="mt-6 text-sm opacity-70">Cargando nodos…</p>}>
        <SiteList searchParams={searchParams} />
      </Suspense>
    </section>
  );
}

async function SiteList({ searchParams }: { searchParams: SearchParams }) {
  await requireSession();

  const params = await searchParams;
  const [{ total }] = await db.select({ total: count() }).from(sites);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(pageNumber(params.page), totalPages);

  // Nodos de la página y, aparte, cuántos contratos vigentes (no cancelados) tiene cada uno
  const [rows, contractCounts] = await Promise.all([
    db.query.sites.findMany({
      orderBy: (sites, { asc }) => [asc(sites.name)],
      limit: PAGE_SIZE,
      offset: (page - 1) * PAGE_SIZE,
      with: { municipality: { with: { department: true } } },
    }),
    db
      .select({ siteId: contracts.siteId, total: count() })
      .from(contracts)
      .where(ne(contracts.status, "cancelled"))
      .groupBy(contracts.siteId),
  ]);

  if (rows.length === 0) {
    return <p className="mt-6 text-sm opacity-70">Todavía no hay nodos registrados.</p>;
  }

  const contractsBySite = new Map(contractCounts.map((row) => [row.siteId, row.total]));

  return (
    <>
      <div className="mt-6 flex justify-end">
        <a href={exportHref("network")} className={exportLinkClass}>
          <ArrowDownTrayIcon className="size-5" aria-hidden="true" />
          Descargar Excel
        </a>
      </div>

      <div className="mt-3 overflow-x-auto rounded-lg border border-black/10 dark:border-white/10">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-nav">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Nombre</th>
              <th scope="col" className="px-4 py-3 font-semibold">Departamento</th>
              <th scope="col" className="px-4 py-3 font-semibold">Municipio</th>
              <th scope="col" className="px-4 py-3 font-semibold">Sector</th>
              <th scope="col" className="px-4 py-3 font-semibold">Colonia</th>
              <th scope="col" className="px-4 py-3 font-semibold">Contratos vigentes</th>
              <th scope="col" className="px-4 py-3 font-semibold">Mapa</th>
              <th scope="col" className="px-4 py-3 font-semibold">
                <span className="sr-only">Acciones</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/10 dark:divide-white/10">
            {rows.map((site) => {
              const detailHref = `/dashboard/network/${site.id}`;
              return (
                <tr key={site.id}>
                  <td className="px-4 py-3 font-medium">
                    <Link href={detailHref} className="hover:underline">
                      {site.name}
                    </Link>
                  </td>
                  <td className="px-4 py-3">{site.municipality.department.name}</td>
                  <td className="px-4 py-3">{site.municipality.name}</td>
                  <td className="px-4 py-3">{site.sector ?? "—"}</td>
                  <td className="px-4 py-3">{site.neighborhood ?? "—"}</td>
                  <td className="px-4 py-3">{contractsBySite.get(site.id) ?? 0}</td>
                  <td className="px-4 py-3">
                    {site.latitude !== null && site.longitude !== null ? (
                      <a
                        href={mapsUrl(site.latitude, site.longitude)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#005595] hover:underline dark:text-[#11B6F0]"
                      >
                        <MapPinIcon className="size-4" aria-hidden="true" />
                        Ver
                      </a>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <Link href={detailHref} className={iconLinkClass} title="Ver ficha">
                        <EyeIcon className="size-5" aria-hidden="true" />
                        <span className="sr-only">Ver ficha de {site.name}</span>
                      </Link>
                      <Link href={`${detailHref}/edit`} className={iconLinkClass} title="Editar">
                        <PencilSquareIcon className="size-5" aria-hidden="true" />
                        <span className="sr-only">Editar {site.name}</span>
                      </Link>
                      <DeleteButton
                        iconOnly
                        label="Eliminar nodo"
                        action={deleteSite.bind(null, site.id)}
                        title="Eliminar nodo"
                        description={
                          <p>
                            Se eliminará el nodo <strong>{site.name}</strong>. Esta acción no se puede
                            deshacer. Solo se puede eliminar un nodo sin contratos, equipos ni tickets.
                          </p>
                        }
                      />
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
        basePath="/dashboard/network"
        params={{}}
      />
    </>
  );
}

const iconLinkClass = "rounded-md p-1.5 opacity-70 hover:bg-black/10 hover:opacity-100 dark:hover:bg-white/10";
const exportLinkClass =
  "inline-flex items-center gap-1.5 rounded-md border border-black/10 px-3 py-2 text-sm font-medium hover:bg-black/10 dark:border-white/10 dark:hover:bg-white/10";
