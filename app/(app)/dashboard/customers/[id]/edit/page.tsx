import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { db } from "@/db";
import { requireSession } from "@/lib/session";
import CustomerForm from "@/components/dashboard/CustomerForm";
import { updateCustomer } from "../../actions";

export const metadata: Metadata = {
  title: "Editar cliente",
};

type Params = Promise<{ id: string }>;

export default function EditCustomerPage({ params }: { params: Params }) {
  return (
    <section className="flex flex-1 flex-col p-8">
      <Link href="/dashboard/customers" className="text-sm opacity-70 hover:underline">
        ← Clientes
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">Editar cliente</h1>

      <Suspense fallback={<p className="mt-6 text-sm opacity-70">Cargando cliente…</p>}>
        <EditCustomerForm params={params} />
      </Suspense>
    </section>
  );
}

async function EditCustomerForm({ params }: { params: Params }) {
  await requireSession();

  // El id viene de la URL: si no es un número válido, 404
  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) notFound();

  const customer = await db.query.customers.findFirst({
    where: (customers, { eq }) => eq(customers.id, Number(id)),
  });
  if (!customer) notFound();

  // Todo como texto, igual que lo envía el formulario (null → "")
  const initialValues = {
    firstName: customer.firstName,
    lastName: customer.lastName,
    dni: customer.dni ?? "",
    phone: customer.phone,
    phone2: customer.phone2 ?? "",
    email: customer.email ?? "",
  };

  return (
    <CustomerForm
      action={updateCustomer.bind(null, customer.id)}
      initialValues={initialValues}
      submitLabel="Guardar cambios"
      cancelHref={`/dashboard/customers/${customer.id}`}
    />
  );
}