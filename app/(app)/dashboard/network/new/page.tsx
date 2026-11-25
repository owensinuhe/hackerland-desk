import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getLocations } from "@/lib/locations";
import { requireSession } from "@/lib/session";
import SiteForm from "@/components/dashboard/SiteForm";
import { createSite } from "../actions";

export const metadata: Metadata = {
  title: "Nuevo nodo",
};

export default function NewSitePage() {
  return (
    <section className="flex flex-1 flex-col p-8">
      <Link href="/dashboard/network" className="text-sm opacity-70 hover:underline">
        ← Red / Nodos
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">Nuevo nodo</h1>

      <Suspense fallback={<p className="mt-6 text-sm opacity-70">Cargando formulario…</p>}>
        <NewSiteForm />
      </Suspense>
    </section>
  );
}

async function NewSiteForm() {
  await requireSession();
  const locations = await getLocations();

  return (
    <SiteForm
      action={createSite}
      initialValues={{}}
      submitLabel="Guardar nodo"
      cancelHref="/dashboard/network"
      locations={locations}
    />
  );
}