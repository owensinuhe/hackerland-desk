import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { asc, eq, or } from "drizzle-orm";
import { db } from "@/db";
import { sites } from "@/db/schema/network";
import { plans } from "@/db/schema/plans";
import { customerName } from "@/lib/format";
import { requireSession } from "@/lib/session";
import ContractForm from "@/components/dashboard/ContractForm";
import { updateContract } from "../../actions";

export const metadata: Metadata = {
  title: "Editar contrato",
};

type Params = Promise<{ id: string }>;

export default function EditContractPage({ params }: { params: Params }) {
  return (
    <section className="flex flex-1 flex-col p-8">
      <Link href="/dashboard/contracts" className="text-sm opacity-70 hover:underline">
        ← Contratos
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">Editar contrato</h1>

      <Suspense fallback={<p className="mt-6 text-sm opacity-70">Cargando contrato…</p>}>
        <EditContractForm params={params} />
      </Suspense>
    </section>
  );
}

async function EditContractForm({ params }: { params: Params }) {
  await requireSession();

  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) notFound();

  const contract = await db.query.contracts.findFirst({
    where: (contracts, { eq }) => eq(contracts.id, Number(id)),
    with: {
      customer: {
        with: {
          addresses: {
            orderBy: (addresses, { asc }) => [asc(addresses.id)],
            with: { municipality: true },
          },
        },
      },
    },
  });
  if (!contract) notFound();

  // Cancelado es final: no se edita
  if (contract.status === "cancelled") {
    return (
      <p className="mt-6 text-sm">
        El contrato N.º {contract.id} está cancelado y ya no se puede editar.{" "}
        <Link href={`/dashboard/contracts/${contract.id}`} className="text-[#005595] underline dark:text-[#11B6F0]">
          Volver a la ficha
        </Link>
      </p>
    );
  }

  const [planList, siteList] = await Promise.all([
    // Planes activos + el actual (aunque ya no esté disponible)
    db
      .select({ id: plans.id, name: plans.name, price: plans.price, active: plans.active })
      .from(plans)
      .where(or(eq(plans.active, true), eq(plans.id, contract.planId)))
      .orderBy(asc(plans.price)),
    db.select({ id: sites.id, name: sites.name }).from(sites).orderBy(asc(sites.name)),
  ]);

  const addressOptions = contract.customer.addresses.map((a) => ({
    id: a.id,
    label: `${a.sector ? `${a.sector}, ` : ""}${a.neighborhood} — ${a.municipality.name}`,
  }));

  const initialValues = {
    addressId: String(contract.addressId),
    planId: String(contract.planId),
    price: contract.price,
    siteId: contract.siteId ? String(contract.siteId) : "",
    ip: contract.ip ?? "",
    installedAt: contract.installedAt ?? "",
    status: contract.status,
  };

  return (
    <>
      <p className="mt-1 text-sm opacity-70">
        Contrato N.º {contract.id} · Cliente:{" "}
        <Link href={`/dashboard/customers/${contract.customer.id}`} className="hover:underline">
          {customerName(contract.customer)}
        </Link>
      </p>

      <ContractForm
        action={updateContract.bind(null, contract.id)}
        initialValues={initialValues}
        submitLabel="Guardar cambios"
        cancelHref={`/dashboard/contracts/${contract.id}`}
        addresses={addressOptions}
        plans={planList}
        sites={siteList}
      />
    </>
  );
}
