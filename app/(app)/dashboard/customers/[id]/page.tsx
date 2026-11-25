import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MapPinIcon, PencilSquareIcon, PlusIcon } from "@heroicons/react/24/outline";
import { db } from "@/db";
import { formatCoordinates, mapsUrl } from "@/lib/coordinates";
import { formatDate, formatLempiras, serviceStatusLabels, serviceStatusTones } from "@/lib/format";
import { getLocations } from "@/lib/locations";
import { requireSession } from "@/lib/session";
import AddressDialog from "@/components/dashboard/AddressDialog";
import Badge from "@/components/dashboard/Badge";
import DeleteButton from "@/components/dashboard/DeleteButton";
import DetailCard, { DetailItem } from "@/components/dashboard/DetailCard";
import { createAddress, deleteCustomer, updateAddress } from "../actions";

export const metadata: Metadata = {
  title: "Cliente",
};

type Params = Promise<{ id: string }>;

const smallActionClass =
  "inline-flex items-center gap-1 rounded-md px-2 py-1 text-sm font-medium text-[#005595] hover:bg-black/10 dark:text-[#11B6F0] dark:hover:bg-white/10";

export default function CustomerPage({ params }: { params: Params }) {
  return (
    <section className="flex flex-1 flex-col p-8">
      <Link href="/dashboard/customers" className="text-sm opacity-70 hover:underline">
        ← Clientes
      </Link>

      <Suspense fallback={<p className="mt-6 text-sm opacity-70">Cargando cliente…</p>}>
        <CustomerDetail params={params} />
      </Suspense>
    </section>
  );
}

async function CustomerDetail({ params }: { params: Params }) {
  await requireSession();

  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) notFound();
  const customerId = Number(id);

  // Cliente, sus servicios y los catálogos (modal de dirección), en paralelo
  const [customer, serviceList, locations] = await Promise.all([
    db.query.customers.findFirst({
      where: (customers, { eq }) => eq(customers.id, customerId),
      with: {
        addresses: {
          orderBy: (addresses, { asc }) => [asc(addresses.id)],
          with: { municipality: { with: { department: true } } },
        },
      },
    }),
    db.query.services.findMany({
      where: (services, { eq }) => eq(services.customerId, customerId),
      orderBy: (services, { desc }) => [desc(services.id)],
      with: { plan: true, address: true, site: true },
    }),
    getLocations(),
  ]);
  if (!customer) notFound();

  const fullName = `${customer.firstName} ${customer.lastName}`;

  return (
    <>
      {/* Encabezado */}
      <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{fullName}</h1>
          <p className="mt-1 text-sm opacity-70">
            Cliente N.º {customer.id} · desde el {formatDate(customer.createdAt)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/dashboard/customers/${customer.id}/edit`}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#005595] px-3 py-2 text-sm font-medium text-white hover:bg-[#004477]"
          >
            <PencilSquareIcon className="size-5" aria-hidden="true" />
            Editar
          </Link>
          <DeleteButton
            action={deleteCustomer.bind(null, customer.id)}
            title="Eliminar cliente"
            description={
              <p>
                Se eliminará a <strong>{fullName}</strong> junto con sus direcciones. Esta acción
                no se puede deshacer. Solo se puede eliminar un cliente que nunca tuvo servicios.
              </p>
            }
          />
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <DetailCard title="Datos de contacto">
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
            <DetailItem label="DNI" value={customer.dni} />
            <DetailItem label="Teléfono" value={<PhoneLink phone={customer.phone} />} />
            <DetailItem label="Teléfono 2" value={customer.phone2 && <PhoneLink phone={customer.phone2} />} />
            <DetailItem label="Correo" value={customer.email} />
          </dl>
        </DetailCard>

        <DetailCard
          title="Direcciones"
          action={
            <AddressDialog
              action={createAddress.bind(null, customer.id)}
              initialValues={{}}
              locations={locations}
              title="Agregar dirección"
              trigger={
                <>
                  <PlusIcon className="size-4" aria-hidden="true" />
                  Agregar
                </>
              }
              triggerClassName={smallActionClass}
            />
          }
        >
          <ul className="divide-y divide-black/10 dark:divide-white/10">
            {customer.addresses.map((address) => (
              <li key={address.id} className="flex items-start justify-between gap-3 py-3 text-sm first:pt-0 last:pb-0">
                <div>
                  <p className="font-medium">
                    {address.neighborhood}
                    {address.sector && ` · ${address.sector}`}
                  </p>
                  <p className="opacity-70">
                    {address.municipality.name}, {address.municipality.department.name}
                  </p>
                  {address.reference && <p className="mt-1 opacity-70">{address.reference}</p>}
                  {address.latitude !== null && address.longitude !== null && (
                    <a
                      href={mapsUrl(address.latitude, address.longitude)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1 inline-flex items-center gap-1 text-[#005595] hover:underline dark:text-[#11B6F0]"
                    >
                      <MapPinIcon className="size-4" aria-hidden="true" />
                      Ver en el mapa
                    </a>
                  )}
                </div>

                <AddressDialog
                  action={updateAddress.bind(null, address.id)}
                  initialValues={{
                    municipalityCode: address.municipalityCode,
                    neighborhood: address.neighborhood,
                    sector: address.sector ?? "",
                    reference: address.reference ?? "",
                    coordinates: formatCoordinates(address.latitude, address.longitude),
                  }}
                  locations={locations}
                  title="Editar dirección"
                  trigger={
                    <>
                      <PencilSquareIcon className="size-5" aria-hidden="true" />
                      <span className="sr-only">Editar dirección</span>
                    </>
                  }
                  triggerClassName="shrink-0 rounded-md p-1.5 hover:bg-black/10 dark:hover:bg-white/10"
                />
              </li>
            ))}
          </ul>
        </DetailCard>
      </div>

      {/* Servicios del cliente */}
      <div className="mt-6">
        <DetailCard
          title={`Servicios (${serviceList.length})`}
          action={
            <Link href={`/dashboard/services/new?customer=${customer.id}`} className={smallActionClass}>
              <PlusIcon className="size-4" aria-hidden="true" />
              Nuevo servicio
            </Link>
          }
        >
          {serviceList.length === 0 ? (
            <p className="text-sm opacity-70">Este cliente todavía no tiene servicios.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-black/10 dark:border-white/10">
                    <th scope="col" className="py-2 pr-4 font-semibold">Servicio</th>
                    <th scope="col" className="py-2 pr-4 font-semibold">Plan</th>
                    <th scope="col" className="py-2 pr-4 font-semibold">Precio</th>
                    <th scope="col" className="py-2 pr-4 font-semibold">Dirección</th>
                    <th scope="col" className="py-2 pr-4 font-semibold">Nodo</th>
                    <th scope="col" className="py-2 pr-4 font-semibold">IP</th>
                    <th scope="col" className="py-2 font-semibold">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/10 dark:divide-white/10">
                  {serviceList.map((service) => (
                    <tr key={service.id}>
                      <td className="py-2 pr-4 font-medium">
                        <Link href={`/dashboard/services/${service.id}`} className="hover:underline">
                          N.º {service.id}
                        </Link>
                      </td>
                      <td className="py-2 pr-4">{service.plan.name}</td>
                      <td className="py-2 pr-4">{formatLempiras(service.agreedPrice)}</td>
                      <td className="py-2 pr-4">{service.address.neighborhood}</td>
                      <td className="py-2 pr-4">{service.site?.name ?? "—"}</td>
                      <td className="py-2 pr-4">{service.ip ?? "—"}</td>
                      <td className="py-2">
                        <Badge tone={serviceStatusTones[service.status]}>
                          {serviceStatusLabels[service.status]}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </DetailCard>
      </div>
    </>
  );
}

// En celular, tocar el número abre la llamada
function PhoneLink({ phone }: { phone: string }) {
  return (
    <a href={`tel:${phone}`} className="hover:underline">
      {phone}
    </a>
  );
}