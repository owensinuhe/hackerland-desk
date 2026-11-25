import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { count, ne } from "drizzle-orm";
import { EyeIcon, MapPinIcon, PencilSquareIcon, PlusIcon } from "@heroicons/react/24/outline";
import { db } from "@/db";
import { services } from "@/db/schema/services";
import { mapsUrl } from "@/lib/coordinates";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Red / Nodos",
};

export default function NetworkPage() {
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
        <SiteList />
      </Suspense>
    </section>
  );
}

async function SiteList() {
  await requireSession();

  // Nodos y, aparte, cuántos servicios vigentes (no cancelados) tiene cada uno
  const [rows, serviceCounts] = await Promise.all([
    db.query.sites.findMany({
      orderBy: (sites, { asc }) => [asc(sites.name)],
      with: { municipality: { with: { department: true } } },
    }),
    db
      .select({ siteId: services.siteId, total: count() })
      .from(services)
      .where(ne(services.status, "cancelled"))
      .groupBy(services.siteId),
  ]);

  if (rows.length === 0) {
    return <p className="mt-6 text-sm opacity-70">Todavía no hay nodos registrados.</p>;
  }

  const servicesBySite = new Map(serviceCounts.map((row) => [row.siteId, row.total]));

  return (
    <div className="mt-6 overflow-x-auto rounded-lg border border-black/10 dark:border-white/10">
      <table className="min-w-full text-left text-sm">
        <thead className="bg-nav">
          <tr>
            <th scope="col" className="px-4 py-3 font-semibold">Nombre</th>
            <th scope="col" className="px-4 py-3 font-semibold">Ubicación</th>
            <th scope="col" className="px-4 py-3 font-semibold">Servicios vigentes</th>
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
                <td className="px-4 py-3">
                  {site.municipality.name}, {site.municipality.department.name}
                </td>
                <td className="px-4 py-3">{servicesBySite.get(site.id) ?? 0}</td>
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
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

const iconLinkClass = "rounded-md p-1.5 opacity-70 hover:bg-black/10 hover:opacity-100 dark:hover:bg-white/10";