import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { and, count, or, sql, type SQL } from "drizzle-orm";
import { EyeIcon, PencilSquareIcon, PlusIcon } from "@heroicons/react/24/outline";
import { db } from "@/db";
import { customers } from "@/db/schema/customers";
import {
  escapeLike,
  linkParams,
  onlyDigits,
  PAGE_SIZE,
  pageNumber,
  type SearchParams,
  searchTerm,
} from "@/lib/search";
import { requireSession } from "@/lib/session";
import Pagination from "@/components/dashboard/Pagination";
import SearchBox, { SearchBoxFallback } from "@/components/dashboard/SearchBox";

export const metadata: Metadata = {
  title: "Clientes",
};

const SEARCH_PLACEHOLDER = "Buscar por nombre, DNI o teléfono";

export default function CustomersPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <section className="flex flex-1 flex-col p-8">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Clientes</h1>
        <Link
          href="/dashboard/customers/new"
          className="inline-flex items-center gap-1.5 rounded-md bg-[#005595] px-3 py-2 text-sm font-medium text-white hover:bg-[#004477]"
        >
          <PlusIcon className="size-5" aria-hidden="true" />
          Nuevo cliente
        </Link>
      </div>

      <div className="mt-6">
        <Suspense fallback={<SearchBoxFallback placeholder={SEARCH_PLACEHOLDER} />}>
          <SearchBox placeholder={SEARCH_PLACEHOLDER} />
        </Suspense>
      </div>

      <Suspense fallback={<p className="mt-6 text-sm opacity-70">Cargando clientes…</p>}>
        <CustomerList searchParams={searchParams} />
      </Suspense>
    </section>
  );
}

async function CustomerList({ searchParams }: { searchParams: SearchParams }) {
  await requireSession();

  const params = await searchParams;
  const q = searchTerm(params.q);
  const where = searchFilter(q);

  // Total (para la paginación) y luego la página pedida
  const [{ total }] = await db.select({ total: count() }).from(customers).where(where);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(pageNumber(params.page), totalPages);

  const rows = await db.query.customers.findMany({
    where,
    orderBy: (customers, { desc }) => [desc(customers.id)],
    limit: PAGE_SIZE,
    offset: (page - 1) * PAGE_SIZE,
    with: {
      // Solo la primera dirección, para la columna "Ubicación"
      addresses: {
        limit: 1,
        orderBy: (addresses, { asc }) => [asc(addresses.id)],
        with: { municipality: true },
      },
    },
  });

  if (rows.length === 0) {
    return (
      <p className="mt-6 text-sm opacity-70">
        {q ? `No se encontraron clientes para “${q}”.` : "Todavía no hay clientes registrados."}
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
              <th scope="col" className="px-4 py-3 font-semibold">Nombre</th>
              <th scope="col" className="px-4 py-3 font-semibold">DNI</th>
              <th scope="col" className="px-4 py-3 font-semibold">Teléfono</th>
              <th scope="col" className="px-4 py-3 font-semibold">Ubicación</th>
              <th scope="col" className="px-4 py-3 font-semibold">
                <span className="sr-only">Acciones</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/10 dark:divide-white/10">
            {rows.map((customer) => {
              const address = customer.addresses[0];
              const detailHref = `/dashboard/customers/${customer.id}`;
              return (
                <tr key={customer.id}>
                  <td className="px-4 py-3 opacity-70">{customer.id}</td>
                  <td className="px-4 py-3 font-medium">
                    <Link href={detailHref} className="hover:underline">
                      {customer.firstName} {customer.lastName}
                    </Link>
                  </td>
                  <td className="px-4 py-3">{customer.dni ?? "—"}</td>
                  <td className="px-4 py-3">{customer.phone}</td>
                  <td className="px-4 py-3">
                    {address ? `${address.neighborhood}, ${address.municipality.name}` : "—"}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <Link href={detailHref} className={iconLinkClass} title="Ver ficha">
                        <EyeIcon className="size-5" aria-hidden="true" />
                        <span className="sr-only">Ver ficha de {customer.firstName}</span>
                      </Link>
                      <Link href={`${detailHref}/edit`} className={iconLinkClass} title="Editar">
                        <PencilSquareIcon className="size-5" aria-hidden="true" />
                        <span className="sr-only">Editar a {customer.firstName}</span>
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
        basePath="/dashboard/customers"
        params={linkParams({ q })}
      />
    </>
  );
}

const iconLinkClass = "rounded-md p-1.5 opacity-70 hover:bg-black/10 hover:opacity-100 dark:hover:bg-white/10";

// Búsqueda:
//  · Nombre: cada palabra debe aparecer en "nombres apellidos", sin importar tildes ni mayúsculas.
//  · DNI y teléfonos: con 4 dígitos o más, se comparan solo los números (sin guiones ni espacios).
function searchFilter(term: string): SQL | undefined {
  if (!term) return undefined;

  const fullName = sql`unaccent(${customers.firstName} || ' ' || ${customers.lastName})`;
  const words = term.split(/\s+/).slice(0, 5);
  const byName = and(
    ...words.map((word) => sql`${fullName} ILIKE unaccent(${`%${escapeLike(word)}%`})`),
  );

  const digits = term.replace(/\D/g, "");
  if (digits.length < 4) return byName;

  const pattern = `%${digits}%`;
  return or(
    byName,
    sql`${onlyDigits(customers.dni)} LIKE ${pattern}`,
    sql`${onlyDigits(customers.phone)} LIKE ${pattern}`,
    sql`${onlyDigits(customers.phone2)} LIKE ${pattern}`,
  );
}