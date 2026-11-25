import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { MapPinIcon, PencilSquareIcon } from "@heroicons/react/24/outline";
import { db } from "@/db";
import { mapsUrl } from "@/lib/coordinates";
import {
  deviceStatusLabels,
  deviceStatusTones,
  formatDate,
  serviceStatusLabels,
  serviceStatusTones,
} from "@/lib/format";
import { requireSession } from "@/lib/session";
import Badge from "@/components/dashboard/Badge";
import DeleteButton from "@/components/dashboard/DeleteButton";
import DetailCard, { DetailItem } from "@/components/dashboard/DetailCard";
import { deleteSite } from "../actions";

export const metadata: Metadata = {
  title: "Nodo",
};

type Params = Promise<{ id: string }>;

export default function SitePage({ params }: { params: Params }) {
  return (
    <section className="flex flex-1 flex-col p-8">
      <Link href="/dashboard/network" className="text-sm opacity-70 hover:underline">
        ← Red / Nodos
      </Link>

      <Suspense fallback={<p className="mt-6 text-sm opacity-70">Cargando nodo…</p>}>
        <SiteDetail params={params} />
      </Suspense>
    </section>
  );
}

async function SiteDetail({ params }: { params: Params }) {
  await requireSession();

  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) notFound();

  const site = await db.query.sites.findFirst({
    where: (sites, { eq }) => eq(sites.id, Number(id)),
    with: {
      municipality: { with: { department: true } },
      devices: { orderBy: (devices, { asc }) => [asc(devices.code)], with: { model: true } },
      services: {
        orderBy: (services, { desc }) => [desc(services.id)],
        with: { customer: true, plan: true },
      },
    },
  });
  if (!site) notFound();

  return (
    <>
      {/* Encabezado */}
      <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{site.name}</h1>
          <p className="mt-1 text-sm opacity-70">
            Nodo N.º {site.id} · desde el {formatDate(site.createdAt)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/dashboard/network/${site.id}/edit`}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#005595] px-3 py-2 text-sm font-medium text-white hover:bg-[#004477]"
          >
            <PencilSquareIcon className="size-5" aria-hidden="true" />
            Editar
          </Link>
          <DeleteButton
            action={deleteSite.bind(null, site.id)}
            title="Eliminar nodo"
            description={
              <p>
                Se eliminará el nodo <strong>{site.name}</strong>. Esta acción no se puede deshacer.
                Solo se puede eliminar un nodo sin servicios, equipos ni tickets.
              </p>
            }
          />
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <DetailCard title="Datos del nodo">
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
            <DetailItem
              label="Municipio"
              value={`${site.municipality.name}, ${site.municipality.department.name}`}
            />
            <DetailItem
              label="Descripción"
              value={site.description && <span className="whitespace-pre-line">{site.description}</span>}
            />
            <DetailItem
              label="Ubicación"
              value={
                site.latitude !== null && site.longitude !== null && (
                  <a
                    href={mapsUrl(site.latitude, site.longitude)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[#005595] hover:underline dark:text-[#11B6F0]"
                  >
                    <MapPinIcon className="size-4" aria-hidden="true" />
                    Ver en el mapa
                  </a>
                )
              }
            />
          </dl>
        </DetailCard>

        <DetailCard title={`Equipos del nodo (${site.devices.length})`}>
          {site.devices.length === 0 ? (
            <p className="text-sm opacity-70">
              Todavía no hay equipos en este nodo. Se asignan desde el módulo Equipos.
            </p>
          ) : (
            <ul className="divide-y divide-black/10 dark:divide-white/10">
              {site.devices.map((device) => (
                <li key={device.id} className="flex items-start justify-between gap-3 py-3 text-sm first:pt-0 last:pb-0">
                  <div>
                    <Link href={`/dashboard/equipment/${device.id}/edit`} className="font-medium hover:underline">
                      {device.model.brand} {device.model.model}
                    </Link>
                    <p className="opacity-70">
                      Código {device.code} · MAC {device.mac}
                      {device.ip && ` · IP ${device.ip}`}
                    </p>
                  </div>
                  <Badge tone={deviceStatusTones[device.status]}>
                    {deviceStatusLabels[device.status]}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </DetailCard>
      </div>

      <div className="mt-6">
        <DetailCard title={`Servicios conectados (${site.services.length})`}>
          {site.services.length === 0 ? (
            <p className="text-sm opacity-70">Todavía no hay servicios conectados a este nodo.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-black/10 dark:border-white/10">
                    <th scope="col" className="py-2 pr-4 font-semibold">Servicio</th>
                    <th scope="col" className="py-2 pr-4 font-semibold">Cliente</th>
                    <th scope="col" className="py-2 pr-4 font-semibold">Plan</th>
                    <th scope="col" className="py-2 pr-4 font-semibold">IP</th>
                    <th scope="col" className="py-2 font-semibold">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/10 dark:divide-white/10">
                  {site.services.map((service) => (
                    <tr key={service.id}>
                      <td className="py-2 pr-4">
                        <Link href={`/dashboard/services/${service.id}`} className="hover:underline">
                          N.º {service.id}
                        </Link>
                      </td>
                      <td className="py-2 pr-4 font-medium">
                        <Link href={`/dashboard/customers/${service.customer.id}`} className="hover:underline">
                          {service.customer.firstName} {service.customer.lastName}
                        </Link>
                      </td>
                      <td className="py-2 pr-4">{service.plan.name}</td>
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