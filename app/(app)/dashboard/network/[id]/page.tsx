import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { and, eq, inArray } from "drizzle-orm";
import { MapPinIcon, PencilSquareIcon, PlusIcon } from "@heroicons/react/24/outline";
import { db } from "@/db";
import { devices } from "@/db/schema/devices";
import { equipmentModels } from "@/db/schema/network";
import { mapsEmbedUrl, mapsUrl } from "@/lib/coordinates";
import {
  contractStatusLabels,
  contractStatusTones,
  customerName,
  formatDate,
} from "@/lib/format";
import { requireSession } from "@/lib/session";
import AssignDeviceDialog from "@/components/dashboard/AssignDeviceDialog";
import Badge from "@/components/dashboard/Badge";
import DeleteButton from "@/components/dashboard/DeleteButton";
import DetailCard, { DetailItem } from "@/components/dashboard/DetailCard";
import { assignSiteDevice, deleteSite, removeSiteDevice } from "../actions";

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
  const siteId = Number(id);

  const [site, inStock] = await Promise.all([
    db.query.sites.findFirst({
      where: (sites, { eq }) => eq(sites.id, siteId),
      with: {
        municipality: { with: { department: true } },
        devices: { orderBy: (devices, { asc }) => [asc(devices.serialNumber)], with: { model: true } },
        contracts: {
          orderBy: (contracts, { desc }) => [desc(contracts.id)],
          with: { customer: true, plan: true },
        },
      },
    }),
    // WAN en bodega (para el modal "Asignar equipo WAN")
    db.query.devices.findMany({
      where: and(
        eq(devices.status, "in_stock"),
        inArray(
          devices.modelId,
          db.select({ id: equipmentModels.id }).from(equipmentModels).where(eq(equipmentModels.type, "wan")),
        ),
      ),
      orderBy: (devices, { asc }) => [asc(devices.serialNumber)],
      with: { model: true },
    }),
  ]);
  if (!site) notFound();

  const hasPoint = site.latitude !== null && site.longitude !== null;
  const deviceOptions = inStock.map((d) => ({
    id: d.id,
    label: `${d.model.brand} ${d.model.model} — serie ${d.serialNumber}${d.mac ? ` · ${d.mac}` : ""}`,
  }));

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
                Solo se puede eliminar un nodo sin contratos, equipos ni tickets.
              </p>
            }
          />
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <DetailCard title="Datos del nodo">
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
            <DetailItem label="Departamento" value={site.municipality.department.name} />
            <DetailItem label="Municipio" value={site.municipality.name} />
            <DetailItem label="Sector" value={site.sector} />
            <DetailItem label="Colonia" value={site.neighborhood} />
            <DetailItem
              label="Descripción"
              value={site.description && <span className="whitespace-pre-line">{site.description}</span>}
            />
            <DetailItem
              label="Ubicación"
              value={
                hasPoint && (
                  <a
                    href={mapsUrl(site.latitude!, site.longitude!)}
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

        <DetailCard title="Mapa">
          {hasPoint ? (
            <iframe
              title={`Mapa de ${site.name}`}
              src={mapsEmbedUrl(site.latitude!, site.longitude!)}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="h-64 w-full rounded-md border border-black/10 dark:border-white/10"
            />
          ) : (
            <p className="text-sm opacity-70">
              Este nodo no tiene coordenadas. Agrégalas desde Editar.
            </p>
          )}
        </DetailCard>
      </div>

      <div className="mt-6">
        <DetailCard
          title={`Equipos del nodo (${site.devices.length})`}
          action={
            <AssignDeviceDialog
              action={assignSiteDevice.bind(null, site.id)}
              options={deviceOptions}
              title="Asignar equipo WAN"
              emptyText="No hay equipos WAN en bodega."
              trigger={
                <>
                  <PlusIcon className="size-4" aria-hidden="true" />
                  Asignar equipo WAN
                </>
              }
              triggerClassName="inline-flex items-center gap-1 rounded-md px-2 py-1 text-sm font-medium text-[#005595] hover:bg-black/10 dark:text-[#11B6F0] dark:hover:bg-white/10"
            />
          }
        >
          {site.devices.length === 0 ? (
            <p className="text-sm opacity-70">Todavía no hay equipos en este nodo.</p>
          ) : (
            <ul className="divide-y divide-black/10 dark:divide-white/10">
              {site.devices.map((device) => (
                <li key={device.id} className="flex items-center justify-between gap-3 py-3 text-sm first:pt-0 last:pb-0">
                  <div>
                    <Link href={`/dashboard/equipment/${device.id}/edit`} className="font-medium hover:underline">
                      {device.model.brand} {device.model.model}
                    </Link>
                    <p className="opacity-70">
                      Serie {device.serialNumber}
                      {device.mac && ` · MAC ${device.mac}`}
                      {device.ip && ` · IP ${device.ip}`}
                    </p>
                  </div>
                  <DeleteButton
                    iconOnly
                    label="Retirar del nodo"
                    pendingLabel="Retirando…"
                    action={removeSiteDevice.bind(null, device.id)}
                    title="Retirar equipo del nodo"
                    description={
                      <p>
                        El equipo <strong>{device.model.brand} {device.model.model}</strong> (serie{" "}
                        {device.serialNumber}) se quitará de este nodo y volverá a bodega.
                      </p>
                    }
                  />
                </li>
              ))}
            </ul>
          )}
        </DetailCard>
      </div>

      <div className="mt-6">
        <DetailCard title={`Contratos conectados (${site.contracts.length})`}>
          {site.contracts.length === 0 ? (
            <p className="text-sm opacity-70">Todavía no hay contratos conectados a este nodo.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-black/10 dark:border-white/10">
                    <th scope="col" className="py-2 pr-4 font-semibold">Contrato</th>
                    <th scope="col" className="py-2 pr-4 font-semibold">Cliente</th>
                    <th scope="col" className="py-2 pr-4 font-semibold">Plan</th>
                    <th scope="col" className="py-2 pr-4 font-semibold">IP</th>
                    <th scope="col" className="py-2 font-semibold">Estado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-black/10 dark:divide-white/10">
                  {site.contracts.map((contract) => (
                    <tr key={contract.id}>
                      <td className="py-2 pr-4">
                        <Link href={`/dashboard/contracts/${contract.id}`} className="hover:underline">
                          N.º {contract.id}
                        </Link>
                      </td>
                      <td className="py-2 pr-4 font-medium">
                        <Link href={`/dashboard/customers/${contract.customer.id}`} className="hover:underline">
                          {customerName(contract.customer)}
                        </Link>
                      </td>
                      <td className="py-2 pr-4">{contract.plan.name}</td>
                      <td className="py-2 pr-4">{contract.ip ?? "—"}</td>
                      <td className="py-2">
                        <Badge tone={contractStatusTones[contract.status]}>
                          {contractStatusLabels[contract.status]}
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
