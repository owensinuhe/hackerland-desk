import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import {
  EyeIcon,
  MapPinIcon,
  NoSymbolIcon,
  PencilSquareIcon,
  PlusIcon,
} from "@heroicons/react/24/outline";
import { db } from "@/db";
import { formatCoordinates, mapsEmbedUrl, mapsUrl } from "@/lib/coordinates";
import {
  contractStatusLabels,
  contractStatusTones,
  customerName,
  customerTypeLabels,
  formatDate,
  formatLempiras,
  formatPhone,
  idTypeLabels,
} from "@/lib/format";
import { getLocations } from "@/lib/locations";
import { requireSession } from "@/lib/session";
import AddressDialog from "@/components/dashboard/AddressDialog";
import Badge from "@/components/dashboard/Badge";
import DeleteButton from "@/components/dashboard/DeleteButton";
import DetailCard, { DetailItem } from "@/components/dashboard/DetailCard";
import { cancelContract } from "@/app/(app)/dashboard/contracts/actions";
import { createAddress, deleteAddress, deleteCustomer, updateAddress } from "../actions";

export const metadata: Metadata = {
  title: "Cliente",
};

type Params = Promise<{ id: string }>;

const smallActionClass =
  "inline-flex items-center gap-1 rounded-md px-2 py-1 text-sm font-medium text-[#005595] hover:bg-black/10 dark:text-[#11B6F0] dark:hover:bg-white/10";
const iconLinkClass = "rounded-md p-1.5 opacity-70 hover:bg-black/10 hover:opacity-100 dark:hover:bg-white/10";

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

  // Cliente, sus contratos vigentes y los catálogos (modal de dirección), en paralelo
  const [customer, contractList, locations] = await Promise.all([
    db.query.customers.findFirst({
      where: (customers, { eq }) => eq(customers.id, customerId),
      with: {
        addresses: {
          orderBy: (addresses, { asc }) => [asc(addresses.id)],
          with: { municipality: { with: { department: true } } },
        },
      },
    }),
    // Solo vigentes (activos y suspendidos): los cancelados se ven en la lista de Contratos
    db.query.contracts.findMany({
      where: (contracts, { and, eq, ne }) =>
        and(eq(contracts.customerId, customerId), ne(contracts.status, "cancelled")),
      orderBy: (contracts, { desc }) => [desc(contracts.id)],
      with: {
        plan: true,
        site: true,
        address: { with: { municipality: { with: { department: true } } } },
      },
    }),
    getLocations(),
  ]);
  if (!customer) notFound();

  const name = customerName(customer);
  // Contratos con coordenadas en su dirección: se muestran en el mapa de abajo
  const mappedContracts = contractList.filter(
    (c) => c.address.latitude !== null && c.address.longitude !== null,
  );

  return (
    <>
      {/* Encabezado */}
      <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{name}</h1>
          <p className="mt-1 text-sm opacity-70">
            Cliente N.º {customer.id} · {customerTypeLabels[customer.customerType]} · desde el{" "}
            {formatDate(customer.createdAt)}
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
                Se eliminará a <strong>{name}</strong> junto con sus direcciones. Esta acción no se
                puede deshacer. Solo se puede eliminar un cliente que nunca tuvo contratos.
              </p>
            }
          />
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <DetailCard title="Datos de contacto">
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
            <DetailItem label="Identificación" value={`${idTypeLabels[customer.idType]} ${customer.idNumber}`} />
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
                    {address.sector && `${address.sector} · `}
                    {address.neighborhood}
                  </p>
                  <p className="opacity-70">
                    {address.municipality.name}, {address.municipality.department.name}
                  </p>
                  {address.reference && <p className="mt-1 opacity-70">{address.reference}</p>}
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  {address.latitude !== null && address.longitude !== null && (
                    <a
                      href={mapsUrl(address.latitude, address.longitude)}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Ver en el mapa"
                      className={iconLinkClass}
                    >
                      <MapPinIcon className="size-5" aria-hidden="true" />
                      <span className="sr-only">Ver en el mapa</span>
                    </a>
                  )}
                  <AddressDialog
                    action={updateAddress.bind(null, address.id)}
                    initialValues={{
                      municipalityCode: address.municipalityCode,
                      sector: address.sector ?? "",
                      neighborhood: address.neighborhood,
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
                    triggerClassName={iconLinkClass}
                  />
                  <DeleteButton
                    iconOnly
                    label="Eliminar dirección"
                    action={deleteAddress.bind(null, address.id)}
                    title="Eliminar dirección"
                    description={
                      <p>
                        Se eliminará la dirección <strong>{address.neighborhood}</strong>. Solo se puede
                        eliminar si ningún contrato la usa (ni cancelado) y no es la única del cliente.
                      </p>
                    }
                  />
                </div>
              </li>
            ))}
          </ul>
        </DetailCard>
      </div>

      {/* Contratos del cliente */}
      <div className="mt-6">
        <DetailCard
          title={`Contratos (${contractList.length})`}
          action={
            <Link href={`/dashboard/contracts/new?customer=${customer.id}`} className={smallActionClass}>
              <PlusIcon className="size-4" aria-hidden="true" />
              Nuevo contrato
            </Link>
          }
        >
          {contractList.length === 0 ? (
            <p className="text-sm opacity-70">Este cliente no tiene contratos vigentes.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-black/10 dark:border-white/10">
                    <th scope="col" className="py-2 pr-4 font-semibold">Contrato</th>
                    <th scope="col" className="py-2 pr-4 font-semibold">Plan</th>
                    <th scope="col" className="py-2 pr-4 font-semibold">Precio</th>
                    <th scope="col" className="py-2 pr-4 font-semibold">Departamento</th>
                    <th scope="col" className="py-2 pr-4 font-semibold">Municipio</th>
                    <th scope="col" className="py-2 pr-4 font-semibold">Dirección</th>
                    <th scope="col" className="py-2 pr-4 font-semibold">Nodo</th>
                    <th scope="col" className="py-2 pr-4 font-semibold">IP</th>
                    <th scope="col" className="py-2 pr-4 font-semibold">Estado</th>
                    <th scope="col" className="py-2 font-semibold">
                      <span className="sr-only">Acciones</span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/10 dark:divide-white/10">
                  {contractList.map((contract) => {
                    const detailHref = `/dashboard/contracts/${contract.id}`;
                    return (
                      <tr key={contract.id}>
                        <td className="py-2 pr-4 font-medium">
                          <Link href={detailHref} className="hover:underline">
                            N.º {contract.id}
                          </Link>
                        </td>
                        <td className="py-2 pr-4">{contract.plan.name}</td>
                        <td className="py-2 pr-4">{formatLempiras(contract.price)}</td>
                        <td className="py-2 pr-4">{contract.address.municipality.department.name}</td>
                        <td className="py-2 pr-4">{contract.address.municipality.name}</td>
                        <td className="py-2 pr-4">{contract.address.neighborhood}</td>
                        <td className="py-2 pr-4">{contract.site?.name ?? "—"}</td>
                        <td className="py-2 pr-4">{contract.ip ?? "—"}</td>
                        <td className="py-2 pr-4">
                          <Badge tone={contractStatusTones[contract.status]}>
                            {contractStatusLabels[contract.status]}
                          </Badge>
                        </td>
                        <td className="py-2">
                          <div className="flex items-center justify-end gap-1">
                            <Link href={detailHref} className={iconLinkClass} title="Ver">
                              <EyeIcon className="size-5" aria-hidden="true" />
                              <span className="sr-only">Ver contrato {contract.id}</span>
                            </Link>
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
                                  El contrato <strong>N.º {contract.id}</strong> quedará cancelado: sus
                                  equipos vuelven a bodega y la IP queda libre. Es definitivo: no se
                                  puede editar ni reactivar, y deja de verse en esta ficha.
                                </p>
                              }
                            />
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </DetailCard>
      </div>

      {/* Mapa de la dirección de cada contrato */}
      {mappedContracts.length > 0 && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          {mappedContracts.map((contract) => (
            <DetailCard
              key={contract.id}
              title={`Contrato N.º ${contract.id} · ${contract.address.neighborhood}`}
            >
              <iframe
                title={`Mapa del contrato N.º ${contract.id}`}
                src={mapsEmbedUrl(contract.address.latitude!, contract.address.longitude!)}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="h-56 w-full rounded-md border border-black/10 dark:border-white/10"
              />
            </DetailCard>
          ))}
        </div>
      )}
    </>
  );
}

// En celular, tocar el número abre la llamada
function PhoneLink({ phone }: { phone: string }) {
  return (
    <a href={`tel:${phone}`} className="hover:underline">
      {formatPhone(phone)}
    </a>
  );
}
