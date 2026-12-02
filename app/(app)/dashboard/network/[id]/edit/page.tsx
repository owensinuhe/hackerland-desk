import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { db } from "@/db";
import { formatCoordinates } from "@/lib/coordinates";
import { getLocations } from "@/lib/locations";
import { requireSession } from "@/lib/session";
import SiteForm from "@/components/dashboard/SiteForm";
import { updateSite } from "../../actions";

export const metadata: Metadata = {
  title: "Editar nodo",
};

type Params = Promise<{ id: string }>;

export default function EditSitePage({ params }: { params: Params }) {
  return (
    <section className="flex flex-1 flex-col p-8">
      <Link href="/dashboard/network" className="text-sm opacity-70 hover:underline">
        ← Red / Nodos
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">Editar nodo</h1>

      <Suspense fallback={<p className="mt-6 text-sm opacity-70">Cargando nodo…</p>}>
        <EditSiteForm params={params} />
      </Suspense>
    </section>
  );
}

async function EditSiteForm({ params }: { params: Params }) {
  await requireSession();

  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) notFound();

  const [site, locations] = await Promise.all([
    db.query.sites.findFirst({ where: (sites, { eq }) => eq(sites.id, Number(id)) }),
    getLocations(),
  ]);
  if (!site) notFound();

  const initialValues = {
    name: site.name,
    municipalityCode: site.municipalityCode,
    sector: site.sector ?? "",
    neighborhood: site.neighborhood ?? "",
    description: site.description ?? "",
    coordinates: formatCoordinates(site.latitude, site.longitude),
  };

  return (
    <SiteForm
      action={updateSite.bind(null, site.id)}
      initialValues={initialValues}
      submitLabel="Guardar cambios"
      cancelHref={`/dashboard/network/${site.id}`}
      locations={locations}
    />
  );
}
