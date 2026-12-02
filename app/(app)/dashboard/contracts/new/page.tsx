import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/db";
import { devices } from "@/db/schema/devices";
import { equipmentModels, sites } from "@/db/schema/network";
import { customerName } from "@/lib/format";
import { first, type SearchParams } from "@/lib/search";
import { requireSession } from "@/lib/session";
import ContractForm, { type PlanSlots } from "@/components/dashboard/ContractForm";
import { createContract } from "../actions";

export const metadata: Metadata = {
  title: "Nuevo contrato",
};

const linkClass = "text-[#005595] underline dark:text-[#11B6F0]";

export default function NewContractPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <section className="flex flex-1 flex-col p-8">
      <Link href="/dashboard/contracts" className="text-sm opacity-70 hover:underline">
        ← Contratos
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">Nuevo contrato</h1>

      <Suspense fallback={<p className="mt-6 text-sm opacity-70">Cargando formulario…</p>}>
        <NewContractForm searchParams={searchParams} />
      </Suspense>
    </section>
  );
}

// Llega desde la ficha del cliente: /dashboard/contracts/new?customer=ID
async function NewContractForm({ searchParams }: { searchParams: SearchParams }) {
  await requireSession();

  const customerParam = first((await searchParams).customer) ?? "";
  if (!/^\d{1,9}$/.test(customerParam)) return <ChooseCustomer />;

  const [customer, planList, siteList, inStock] = await Promise.all([
    db.query.customers.findFirst({
      where: (customers, { eq }) => eq(customers.id, Number(customerParam)),
      with: {
        addresses: {
          orderBy: (addresses, { asc }) => [asc(addresses.id)],
          with: { municipality: true },
        },
      },
    }),
    // Planes activos con sus equipos (cuántos LAN y TV incluye cada uno)
    db.query.plans.findMany({
      where: (plans, { eq }) => eq(plans.active, true),
      orderBy: (plans, { asc }) => [asc(plans.price)],
      columns: { id: true, name: true, price: true, active: true },
      with: { equipment: { columns: { type: true, quantity: true } } },
    }),
    db.select({ id: sites.id, name: sites.name }).from(sites).orderBy(asc(sites.name)),
    // LAN/TV en bodega: los equipos del contrato
    db.query.devices.findMany({
      where: and(
        eq(devices.status, "in_stock"),
        inArray(
          devices.modelId,
          db
            .select({ id: equipmentModels.id })
            .from(equipmentModels)
            .where(inArray(equipmentModels.type, ["lan", "tv"])),
        ),
      ),
      orderBy: (devices, { asc }) => [asc(devices.serialNumber)],
      with: { model: true },
    }),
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

  if (inStock.length === 0) {
    return (
      <p className="mt-6 text-sm">
        No hay equipos LAN ni TV en bodega, y todo contrato necesita al menos uno.{" "}
        <Link href="/dashboard/equipment/new" className={linkClass}>Registrar un equipo</Link>.
      </p>
    );
  }

  // Hoy en Honduras, en formato de <input type="date">: "2026-11-24"
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Tegucigalpa" }).format(new Date());

  const addressOptions = customer.addresses.map((a) => ({
    id: a.id,
    label: `${a.sector ? `${a.sector}, ` : ""}${a.neighborhood} — ${a.municipality.name}`,
  }));

  const planOptions = planList.map(({ id, name, price, active }) => ({ id, name, price, active }));

  // Cuántos LAN y TV incluye cada plan: un campo de equipo por cada uno
  const planSlots: Record<string, PlanSlots> = Object.fromEntries(
    planList.map((p) => [
      String(p.id),
      {
        lan: p.equipment.find((e) => e.type === "lan")?.quantity ?? 0,
        tv: p.equipment.find((e) => e.type === "tv")?.quantity ?? 0,
      },
    ]),
  );

  const deviceOptions = inStock.map((d) => ({
    id: d.id,
    type: d.model.type,
    label: `${d.model.brand} ${d.model.model} — serie ${d.serialNumber}`,
  }));

  return (
    <>
      <p className="mt-1 text-sm opacity-70">
        Cliente:{" "}
        <Link href={`/dashboard/customers/${customer.id}`} className="hover:underline">
          {customerName(customer)}
        </Link>
      </p>

      <ContractForm
        action={createContract.bind(null, customer.id)}
        initialValues={{
          // Si tiene una sola dirección, ya va elegida
          addressId: addressOptions.length === 1 ? String(addressOptions[0].id) : "",
          installedAt: today,
        }}
        submitLabel="Guardar contrato"
        cancelHref={`/dashboard/customers/${customer.id}`}
        addresses={addressOptions}
        plans={planOptions}
        sites={siteList}
        devices={deviceOptions}
        planSlots={planSlots}
      />
    </>
  );
}

function ChooseCustomer() {
  return (
    <p className="mt-6 text-sm">
      Los contratos se crean desde la ficha del cliente. Busca al cliente en{" "}
      <Link href="/dashboard/customers" className={linkClass}>Clientes</Link> y usa
      el botón “Nuevo contrato”.
    </p>
  );
}
