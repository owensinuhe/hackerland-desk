import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { count } from "drizzle-orm";
import {
  ArrowDownTrayIcon,
  EyeIcon,
  PencilSquareIcon,
  PlusIcon,
} from "@heroicons/react/24/outline";
import { db } from "@/db";
import { customers } from "@/db/schema/customers";
import { customerName, formatPhone, idTypeLabels } from "@/lib/format";
import {
  customerFilters,
  exportHref,
  linkParams,
  PAGE_SIZE,
  pageNumber,
  type SearchParams,
} from "@/lib/search";
import { requireSession } from "@/lib/session";
import DeleteButton from "@/components/dashboard/DeleteButton";
import Pagination from "@/components/dashboard/Pagination";
import SearchBox, { SearchBoxFallback } from "@/components/dashboard/SearchBox";
import { deleteCustomer } from "./actions";

export const metadata: Metadata = {
  title: "Clientes",
};

const SEARCH_PLACEHOLDER = "Buscar por nombre, identificación o teléfono";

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
  const { filters, where } = customerFilters(params);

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
      // Solo la primera dirección, para las columnas de ubicación
      addresses: {
        limit: 1,
        orderBy: (addresses, { asc }) => [asc(addresses.id)],
        with: { municipality: { with: { department: true } } },
      },
    },
  });

  if (rows.length === 0) {
    return (
      <p className="mt-6 text-sm opacity-70">
        {filters.q ? `No se encontraron clientes para “${filters.q}”.` : "Todavía no hay clientes registrados."}
      </p>
    );
  }

  return (
    <>
      <div className="mt-6 flex justify-end">
        <a href={exportHref("customers", filters)} className={exportLinkClass}>
          <ArrowDownTrayIcon className="size-5" aria-hidden="true" />
          Descargar Excel
        </a>
      </div>

      <div className="mt-3 overflow-x-auto rounded-lg border border-black/10 dark:border-white/10">
        <table className="min-w-full text-left text-sm">
          <thead className="bg-nav">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">N.º</th>
              <th scope="col" className="px-4 py-3 font-semibold">Nombre</th>
              <th scope="col" className="px-4 py-3 font-semibold">Identificación</th>
              <th scope="col" className="px-4 py-3 font-semibold">Teléfono</th>
              <th scope="col" className="px-4 py-3 font-semibold">Departamento</th>
              <th scope="col" className="px-4 py-3 font-semibold">Municipio</th>
              <th scope="col" className="px-4 py-3 font-semibold">Sector</th>
              <th scope="col" className="px-4 py-3 font-semibold">Colonia</th>
              <th scope="col" className="px-4 py-3 font-semibold">
                <span className="sr-only">Acciones</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/10 dark:divide-white/10">
            {rows.map((customer) => {
              const address = customer.addresses[0];
              const name = customerName(customer);
              const detailHref = `/dashboard/customers/${customer.id}`;
              return (
                <tr key={customer.id}>
                  <td className="px-4 py-3 opacity-70">{customer.id}</td>
                  <td className="px-4 py-3 font-medium">
                    <Link href={detailHref} className="hover:underline">
                      {name}
                    </Link>
                    {customer.customerType === "company" && (
                      <span className="ml-1 font-normal opacity-60">· Empresa</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    <span className="opacity-60">{idTypeLabels[customer.idType]}</span> {customer.idNumber}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">{formatPhone(customer.phone)}</td>
                  <td className="px-4 py-3">{address?.municipality.department.name ?? "—"}</td>
                  <td className="px-4 py-3">{address?.municipality.name ?? "—"}</td>
                  <td className="px-4 py-3">{address?.sector ?? "—"}</td>
                  <td className="px-4 py-3">{address?.neighborhood ?? "—"}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <Link href={detailHref} className={iconLinkClass} title="Ver ficha">
                        <EyeIcon className="size-5" aria-hidden="true" />
                        <span className="sr-only">Ver ficha de {name}</span>
                      </Link>
                      <Link href={`${detailHref}/edit`} className={iconLinkClass} title="Editar">
                        <PencilSquareIcon className="size-5" aria-hidden="true" />
                        <span className="sr-only">Editar a {name}</span>
                      </Link>
                      <DeleteButton
                        iconOnly
                        label="Eliminar cliente"
                        action={deleteCustomer.bind(null, customer.id)}
                        title="Eliminar cliente"
                        description={
                          <p>
                            Se eliminará a <strong>{name}</strong> junto con sus direcciones. Esta
                            acción no se puede deshacer. Solo se puede eliminar un cliente que nunca
                            tuvo contratos.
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
        basePath="/dashboard/customers"
        params={linkParams(filters)}
      />
    </>
  );
}

const iconLinkClass = "rounded-md p-1.5 opacity-70 hover:bg-black/10 hover:opacity-100 dark:hover:bg-white/10";
const exportLinkClass =
  "inline-flex items-center gap-1.5 rounded-md border border-black/10 px-3 py-2 text-sm font-medium hover:bg-black/10 dark:border-white/10 dark:hover:bg-white/10";
