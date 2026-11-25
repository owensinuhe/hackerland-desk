import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { asc, eq, or } from "drizzle-orm";
import { db } from "@/db";
import { sites } from "@/db/schema/network";
import { plans } from "@/db/schema/plans";
import { requireSession } from "@/lib/session";
import ServiceForm from "@/components/dashboard/ServiceForm";
import { updateService } from "../../actions";

export const metadata: Metadata = {
  title: "Editar servicio",
};

type Params = Promise<{ id: string }>;

export default function EditServicePage({ params }: { params: Params }) {
  return (
    <section className="flex flex-1 flex-col p-8">
      <Link href="/dashboard/services" className="text-sm opacity-70 hover:underline">
        ← Servicios
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">Editar servicio</h1>

      <Suspense fallback={<p className="mt-6 text-sm opacity-70">Cargando servicio…</p>}>
        <EditServiceForm params={params} />
      </Suspense>
    </section>
  );
}

async function EditServiceForm({ params }: { params: Params }) {
  await requireSession();

  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) notFound();

  const service = await db.query.services.findFirst({
    where: (services, { eq }) => eq(services.id, Number(id)),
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
  if (!service) notFound();

  const [planList, siteList] = await Promise.all([
    // Planes activos + el actual (aunque ya no se ofrezca)
    db
      .select({ id: plans.id, name: plans.name, price: plans.price, active: plans.active })
      .from(plans)
      .where(or(eq(plans.active, true), eq(plans.id, service.planId)))
      .orderBy(asc(plans.price)),
    db.select({ id: sites.id, name: sites.name }).from(sites).orderBy(asc(sites.name)),
  ]);

  const addressOptions = service.customer.addresses.map((a) => ({
    id: a.id,
    label: `${a.neighborhood}${a.sector ? `, ${a.sector}` : ""} — ${a.municipality.name}`,
  }));

  const initialValues = {
    addressId: String(service.addressId),
    planId: String(service.planId),
    agreedPrice: service.agreedPrice,
    siteId: service.siteId ? String(service.siteId) : "",
    ip: service.ip ?? "",
    installedAt: service.installedAt ?? "",
    status: service.status,
  };

  return (
    <>
      <p className="mt-1 text-sm opacity-70">
        Servicio N.º {service.id} · Cliente:{" "}
        <Link href={`/dashboard/customers/${service.customer.id}`} className="hover:underline">
          {service.customer.firstName} {service.customer.lastName}
        </Link>
      </p>

      <ServiceForm
        action={updateService.bind(null, service.id)}
        initialValues={initialValues}
        submitLabel="Guardar cambios"
        cancelHref={`/dashboard/services/${service.id}`}
        addresses={addressOptions}
        plans={planList}
        sites={siteList}
        showStatus
      />
    </>
  );
}