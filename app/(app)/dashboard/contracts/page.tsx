import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { count } from "drizzle-orm";
import {
  ArrowDownTrayIcon,
  EyeIcon,
  NoSymbolIcon,
  PencilSquareIcon,
  PlusIcon,
} from "@heroicons/react/24/outline";
import { db } from "@/db";
import { contracts, contractStatus } from "@/db/schema/contracts";
import {
  contractStatusLabels,
  contractStatusTones,
  customerName,
  formatLempiras,
} from "@/lib/format";
import {
  contractFilters,
  exportHref,
  linkParams,
  PAGE_SIZE,
  pageNumber,
  type SearchParams,
} from "@/lib/search";
import { requireSession } from "@/lib/session";
import Badge from "@/components/dashboard/Badge";
import DeleteButton from "@/components/dashboard/DeleteButton";
import FilterSelect from "@/components/dashboard/FilterSelect";
import Pagination from "@/components/dashboard/Pagination";
import SearchBox, { SearchBoxFallback } from "@/components/dashboard/SearchBox";
import { cancelContract } from "./actions";

export const metadata: Metadata = {
  title: "Contratos",
};

const SEARCH_PLACEHOLDER = "Buscar por cliente, IP o N.º de contrato";

export default function ContractsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <section className="flex flex-1 flex-col p-8">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Contratos</h1>
        <Link
          href="/dashboard/contracts/new"
          className="inline-flex items-center gap-1.5 rounded-md bg-[#005595] px-3 py-2 text-sm font-medium text-white hover:bg-[#004477]"
        >
          <PlusIcon className="size-5" aria-hidden="true" />
          Nuevo contrato
        </Link>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Suspense fallback={<SearchBoxFallback placeholder={SEARCH_PLACEHOLDER} />}>
          <SearchBox placeholder={SEARCH_PLACEHOLDER} />
          <FilterSelect
            param="status"
            label="Estado"
            options={contractStatus.enumValues.map((s) => ({ value: s, label: contractStatusLabels[s] }))}
          />
        </Suspense>
      </div>

      <Suspense fallback={<p className="mt-6 text-sm opacity-70">Cargando contratos…</p>}>
        <ContractList searchParams={searchParams} />
      </Suspense>
    </section>
  );
}

async function ContractList({ searchParams }: { searchParams: SearchParams }) {
  await requireSession();

  const params = await searchParams;
  const { filters, where } = contractFilters(params);

  const [{ total }] = await db.select({ total: count() }).from(contracts).where(where);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(pageNumber(params.page), totalPages);

  const rows = await db.query.contracts.findMany({
    where,
    orderBy: (contracts, { desc }) => [desc(contracts.id)],
    limit: PAGE_SIZE,
    offset: (page - 1) * PAGE_SIZE,
    with: { customer: true, plan: true, site: true },
  });

  if (rows.length === 0) {
    return (
      <p className="mt-6 text-sm opacity-70">
        {filters.q || filters.status
          ? "No se encontraron contratos con esos filtros."
          : "Todavía no hay contratos registrados."}
      </p>
    );
  }

  return (
    <>
      <div className="mt-6 flex justify-end">
        <a href={exportHref("contracts", filters)} className={exportLinkClass}>
          <ArrowDownTrayIcon className="size-5" aria-hidden="true" />
          Descargar Excel
        </a>
      </div>

      <div className="mt-3 overflow-x-auto rounded-lg border border-black/10 dark:border-white/10">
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
            {rows.map((contract) => {
              const detailHref = `/dashboard/contracts/${contract.id}`;
              return (
                <tr key={contract.id}>
                  <td className="px-4 py-3">
                    <Link href={detailHref} className="hover:underline">{contract.id}</Link>
                  </td>
                  <td className="px-4 py-3 font-medium">
                    <Link href={`/dashboard/customers/${contract.customer.id}`} className="hover:underline">
                      {customerName(contract.customer)}
                    </Link>
                  </td>
                  <td className="px-4 py-3">{contract.plan.name}</td>
                  <td className="px-4 py-3">{formatLempiras(contract.price)}</td>
                  <td className="px-4 py-3">{contract.site?.name ?? "—"}</td>
                  <td className="px-4 py-3">{contract.ip ?? "—"}</td>
                  <td className="px-4 py-3">
                    <Badge tone={contractStatusTones[contract.status]}>
                      {contractStatusLabels[contract.status]}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <Link href={detailHref} className={iconLinkClass} title="Ver">
                        <EyeIcon className="size-5" aria-hidden="true" />
                        <span className="sr-only">Ver contrato {contract.id}</span>
                      </Link>
                      {/* Cancelado es final: no se edita ni se vuelve a cancelar */}
                      {contract.status !== "cancelled" && (
                        <>
                          <Link href={`${detailHref}/edit`} className={iconLinkClass} title="Editar">
                            <PencilSquareIcon className="size-5" aria-hidden="true" />
                            <span className="sr-only">Editar contrato {contract.id}</span>
                          </Link>
                          <DeleteButton
                            iconOnly
                            icon={<NoSymbolIcon className="size-5" aria-hidden="true" />}
                            label="Cancelar contrato"
                            pendingLabel="Cancelando…"
                            dismissLabel="Volver"
                            action={cancelContract.bind(null, contract.id)}
                            title="Cancelar contrato"
                            description={
                              <p>
                                El contrato <strong>N.º {contract.id}</strong> de{" "}
                                {customerName(contract.customer)} quedará cancelado: sus equipos vuelven
                                a bodega y la IP queda libre. Es definitivo: no se puede editar ni
                                reactivar.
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
        basePath="/dashboard/contracts"
        params={linkParams(filters)}
      />
    </>
  );
}

const iconLinkClass = "rounded-md p-1.5 opacity-70 hover:bg-black/10 hover:opacity-100 dark:hover:bg-white/10";
const exportLinkClass =
  "inline-flex items-center gap-1.5 rounded-md border border-black/10 px-3 py-2 text-sm font-medium hover:bg-black/10 dark:border-white/10 dark:hover:bg-white/10";
