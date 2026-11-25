import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { asc, eq } from "drizzle-orm";
import { db } from "@/db";
import { sites } from "@/db/schema/network";
import { plans } from "@/db/schema/plans";
import { first, type SearchParams } from "@/lib/search";
import { requireSession } from "@/lib/session";
import ServiceForm from "@/components/dashboard/ServiceForm";
import { createService } from "../actions";

export const metadata: Metadata = {
  title: "Nuevo servicio",
};

const linkClass = "text-[#005595] underline dark:text-[#11B6F0]";

export default function NewServicePage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <section className="flex flex-1 flex-col p-8">
      <Link href="/dashboard/services" className="text-sm opacity-70 hover:underline">
        ← Servicios
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">Nuevo servicio</h1>

      <Suspense fallback={<p className="mt-6 text-sm opacity-70">Cargando formulario…</p>}>
        <NewServiceForm searchParams={searchParams} />
      </Suspense>
    </section>
  );
}

// Llega desde la ficha del cliente: /dashboard/services/new?customer=ID
async function NewServiceForm({ searchParams }: { searchParams: SearchParams }) {
  await requireSession();

  const customerParam = first((await searchParams).customer) ?? "";
  if (!/^\d{1,9}$/.test(customerParam)) return <ChooseCustomer />;

  const [customer, planList, siteList] = await Promise.all([
    db.query.customers.findFirst({
      where: (customers, { eq }) => eq(customers.id, Number(customerParam)),
      with: {
        addresses: {
          orderBy: (addresses, { asc }) => [asc(addresses.id)],
          with: { municipality: true },
        },
      },
    }),
    db
      .select({ id: plans.id, name: plans.name, price: plans.price, active: plans.active })
      .from(plans)
      .where(eq(plans.active, true))
      .orderBy(asc(plans.price)),
    db.select({ id: sites.id, name: sites.name }).from(sites).orderBy(asc(sites.name)),
  ]);
  if (!customer) return <ChooseCustomer />;

  if (planList.length === 0) {
    return (
      <p className="mt-6 text-sm">
        Primero registra un plan activo en{" "}
        <Link href="/dashboard/plans/new" className={linkClass}>Planes</Link>.
      </p>
    );
  }

  // Hoy en Honduras, en formato de <input type="date">: "2026-11-24"
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Tegucigalpa" }).format(new Date());

  const addressOptions = customer.addresses.map((a) => ({
    id: a.id,
    label: `${a.neighborhood}${a.sector ? `, ${a.sector}` : ""} — ${a.municipality.name}`,
  }));

  return (
    <>
      <p className="mt-1 text-sm opacity-70">
        Cliente:{" "}
        <Link href={`/dashboard/customers/${customer.id}`} className="hover:underline">
          {customer.firstName} {customer.lastName}
        </Link>
      </p>

      <ServiceForm
        action={createService.bind(null, customer.id)}
        initialValues={{
          // Si tiene una sola dirección, ya va elegida
          addressId: addressOptions.length === 1 ? String(addressOptions[0].id) : "",
          installedAt: today,
          status: "active",
        }}
        submitLabel="Guardar servicio"
        cancelHref={`/dashboard/customers/${customer.id}`}
        addresses={addressOptions}
        plans={planList}
        sites={siteList}
        showStatus={false}
      />
    </>
  );
}

function ChooseCustomer() {
  return (
    <p className="mt-6 text-sm">
      Los servicios se crean desde la ficha del cliente. Busca al cliente en{" "}
      <Link href="/dashboard/customers" className={linkClass}>Clientes</Link> y usa
      el botón “Nuevo servicio”.
    </p>
  );
}