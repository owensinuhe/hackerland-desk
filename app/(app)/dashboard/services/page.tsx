import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { and, count, eq, inArray, or, sql, type SQL } from "drizzle-orm";
import { EyeIcon, PencilSquareIcon, PlusIcon } from "@heroicons/react/24/outline";
import { db } from "@/db";
import { customers } from "@/db/schema/customers";
import { services } from "@/db/schema/services";
import { formatLempiras, serviceStatusLabels, serviceStatusTones } from "@/lib/format";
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
import FilterSelect from "@/components/dashboard/FilterSelect";
import Pagination from "@/components/dashboard/Pagination";
import SearchBox, { SearchBoxFallback } from "@/components/dashboard/SearchBox";

export const metadata: Metadata = {
  title: "Servicios",
};

const SEARCH_PLACEHOLDER = "Buscar por cliente, IP o N.º de servicio";
const STATUSES = ["active", "suspended", "cancelled"] as const;

export default function ServicesPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <section className="flex flex-1 flex-col p-8">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Servicios</h1>
        <Link
          href="/dashboard/services/new"
          className="inline-flex items-center gap-1.5 rounded-md bg-[#005595] px-3 py-2 text-sm font-medium text-white hover:bg-[#004477]"
        >
          <PlusIcon className="size-5" aria-hidden="true" />
          Nuevo servicio
        </Link>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Suspense fallback={<SearchBoxFallback placeholder={SEARCH_PLACEHOLDER} />}>
          <SearchBox placeholder={SEARCH_PLACEHOLDER} />
          <FilterSelect
            param="status"
            label="Estado"
            options={STATUSES.map((s) => ({ value: s, label: serviceStatusLabels[s] }))}
          />
        </Suspense>
      </div>

      <Suspense fallback={<p className="mt-6 text-sm opacity-70">Cargando servicios…</p>}>
        <ServiceList searchParams={searchParams} />
      </Suspense>
    </section>
  );
}

async function ServiceList({ searchParams }: { searchParams: SearchParams }) {
  await requireSession();

  const params = await searchParams;
  const q = searchTerm(params.q);
  const status = oneOf(STATUSES, params.status);

  const where = and(searchFilter(q), status ? eq(services.status, status) : undefined);

  const [{ total }] = await db.select({ total: count() }).from(services).where(where);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(pageNumber(params.page), totalPages);

  const rows = await db.query.services.findMany({
    where,
    orderBy: (services, { desc }) => [desc(services.id)],
    limit: PAGE_SIZE,
    offset: (page - 1) * PAGE_SIZE,
    with: { customer: true, plan: true, site: true },
  });

  if (rows.length === 0) {
    return (
      <p className="mt-6 text-sm opacity-70">
        {q || status ? "No se encontraron servicios con esos filtros." : "Todavía no hay servicios registrados."}
      </p>
    );
  }

  return (
    <>
      <div className="mt-6 overflow-x-auto rounded-lg border border-black/10 dark:border-white/10">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-nav">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">N.º</th>
              <th scope="col" className="px-4 py-3 font-semibold">Cliente</th>
              <th scope="col" className="px-4 py-3 font-semibold">Plan</th>
              <th scope="col" className="px-4 py-3 font-semibold">Precio</th>
              <th scope="col" className="px-4 py-3 font-semibold">Nodo</th>
              <th scope="col" className="px-4 py-3 font-semibold">IP</th>
              <th scope="col" className="px-4 py-3 font-semibold">Estado</th>
              <th scope="col" className="px-4 py-3 font-semibold">
                <span className="sr-only">Acciones</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/10 dark:divide-white/10">
            {rows.map((service) => {
              const detailHref = `/dashboard/services/${service.id}`;
              return (
                <tr key={service.id}>
                  <td className="px-4 py-3">
                    <Link href={detailHref} className="hover:underline">{service.id}</Link>
                  </td>
                  <td className="px-4 py-3 font-medium">
                    <Link href={`/dashboard/customers/${service.customer.id}`} className="hover:underline">
                      {service.customer.firstName} {service.customer.lastName}
                    </Link>
                  </td>
                  <td className="px-4 py-3">{service.plan.name}</td>
                  <td className="px-4 py-3">{formatLempiras(service.agreedPrice)}</td>
                  <td className="px-4 py-3">{service.site?.name ?? "—"}</td>
                  <td className="px-4 py-3">{service.ip ?? "—"}</td>
                  <td className="px-4 py-3">
                    <Badge tone={serviceStatusTones[service.status]}>
                      {serviceStatusLabels[service.status]}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <Link href={detailHref} className={iconLinkClass} title="Ver">
                        <EyeIcon className="size-5" aria-hidden="true" />
                        <span className="sr-only">Ver servicio {service.id}</span>
                      </Link>
                      <Link href={`${detailHref}/edit`} className={iconLinkClass} title="Editar">
                        <PencilSquareIcon className="size-5" aria-hidden="true" />
                        <span className="sr-only">Editar servicio {service.id}</span>
                      </Link>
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
        basePath="/dashboard/services"
        params={linkParams({ q, status })}
      />
    </>
  );
}

const iconLinkClass = "rounded-md p-1.5 opacity-70 hover:bg-black/10 hover:opacity-100 dark:hover:bg-white/10";

// Búsqueda: nombre del cliente (sin tildes), IP (empieza con…) o N.º de servicio
function searchFilter(term: string): SQL | undefined {
  if (!term) return undefined;

  const fullName = sql`unaccent(${customers.firstName} || ' ' || ${customers.lastName})`;
  const words = term.split(/\s+/).slice(0, 5);
  const nameMatch = and(
    ...words.map((word) => sql`${fullName} ILIKE unaccent(${`%${escapeLike(word)}%`})`),
  );

  const conditions: (SQL | undefined)[] = [
    inArray(services.customerId, db.select({ id: customers.id }).from(customers).where(nameMatch)),
  ];
  if (/^[\d.]+$/.test(term)) conditions.push(sql`host(${services.ip}) LIKE ${`${term}%`}`);
  if (/^\d{1,9}$/.test(term)) conditions.push(eq(services.id, Number(term)));

  return or(...conditions);
}