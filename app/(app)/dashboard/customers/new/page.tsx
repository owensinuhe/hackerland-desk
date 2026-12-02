import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { phoneCountries } from "@/lib/format";
import { getLocations } from "@/lib/locations";
import { requireSession } from "@/lib/session";
import CustomerForm from "@/components/dashboard/CustomerForm";
import { createCustomer } from "../actions";

export const metadata: Metadata = {
  title: "Nuevo cliente",
};

export default function NewCustomerPage() {
  return (
    <section className="flex flex-1 flex-col p-8">
      <Link href="/dashboard/customers" className="text-sm opacity-70 hover:underline">
        ← Clientes
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">Nuevo cliente</h1>

      <Suspense fallback={<p className="mt-6 text-sm opacity-70">Cargando formulario…</p>}>
        <NewCustomerForm />
      </Suspense>
    </section>
  );
}

// Carga los catálogos (departamentos y municipios) y arma el formulario
async function NewCustomerForm() {
  await requireSession();
  const locations = await getLocations();

  return (
    <CustomerForm
      action={createCustomer}
      initialValues={{ customerType: "individual", idType: "dni", phoneCountry: "HN", phone2Country: "HN" }}
      submitLabel="Guardar cliente"
      cancelHref="/dashboard/customers"
      countries={phoneCountries()}
      locations={locations}
    />
  );
}
