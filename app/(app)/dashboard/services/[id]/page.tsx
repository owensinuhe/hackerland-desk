import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { and, eq, inArray } from "drizzle-orm";
import { MapPinIcon, PencilSquareIcon, PlusIcon } from "@heroicons/react/24/outline";
import { db } from "@/db";
import { devices } from "@/db/schema/devices";
import { equipmentModels } from "@/db/schema/network";
import { mapsUrl } from "@/lib/coordinates";
import {
  equipmentTypeLabels,
  formatDate,
  formatDay,
  formatLempiras,
  serviceStatusLabels,
  serviceStatusTones,
} from "@/lib/format";
import { requireSession } from "@/lib/session";
import AssignDeviceDialog from "@/components/dashboard/AssignDeviceDialog";
import Badge from "@/components/dashboard/Badge";
import DeleteButton from "@/components/dashboard/DeleteButton";
import DetailCard, { DetailItem } from "@/components/dashboard/DetailCard";
import { assignDevice, removeDevice } from "../actions";

export const metadata: Metadata = {
  title: "Servicio",
};

type Params = Promise<{ id: string }>;

export default function ServicePage({ params }: { params: Params }) {
  return (
    <section className="flex flex-1 flex-col p-8">
      <Link href="/dashboard/services" className="text-sm opacity-70 hover:underline">
        ← Servicios
      </Link>

      <Suspense fallback={<p className="mt-6 text-sm opacity-70">Cargando servicio…</p>}>
        <ServiceDetail params={params} />
      </Suspense>
    </section>
  );
}

async function ServiceDetail({ params }: { params: Params }) {
  await requireSession();

  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) notFound();
  const serviceId = Number(id);

  const [service, assigned, inStock] = await Promise.all([
    db.query.services.findFirst({
      where: (services, { eq }) => eq(services.id, serviceId),
      with: {
        customer: true,
        plan: { with: { equipment: true } },
        address: { with: { municipality: { with: { department: true } } } },
        site: true,
      },
    }),
    // Equipos asignados a este servicio
    db.query.devices.findMany({
      where: eq(devices.serviceId, serviceId),
      orderBy: (devices, { asc }) => [asc(devices.code)],
      with: { model: true },
    }),
    // LAN/TV en bodega (para el modal "Asignar equipo")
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
      orderBy: (devices, { asc }) => [asc(devices.code)],
      with: { model: true },
    }),
  ]);
  if (!service) notFound();

  const customerName = `${service.customer.firstName} ${service.customer.lastName}`;
  const address = service.address;
  const included = service.plan.equipment
    .map((item) => `${item.quantity} ${equipmentTypeLabels[item.type]}`)
    .join(" · ");
  const cancelled = service.status === "cancelled";

  const deviceOptions = inStock.map((d) => ({
    id: d.id,
    label: `${d.code} — ${d.model.brand} ${d.model.model} (${equipmentTypeLabels[d.model.type]}) · ${d.mac}`,
  }));

  return (
    <>
      {/* Encabezado */}
      <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold">Servicio N.º {service.id}</h1>
            <Badge tone={serviceStatusTones[service.status]}>
              {serviceStatusLabels[service.status]}
            </Badge>
          </div>
          <p className="mt-1 text-sm opacity-70">
            <Link href={`/dashboard/customers/${service.customer.id}`} className="hover:underline">
              {customerName}
            </Link>{" "}
            · registrado el {formatDate(service.createdAt)}
          </p>
        </div>

        <Link
          href={`/dashboard/services/${service.id}/edit`}
          className="inline-flex items-center gap-1.5 rounded-md bg-[#005595] px-3 py-2 text-sm font-medium text-white hover:bg-[#004477]"
        >
          <PencilSquareIcon className="size-5" aria-hidden="true" />
          Editar
        </Link>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <DetailCard title="Contrato">
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
            <DetailItem
              label="Plan"
              value={`${service.plan.name} (↓ ${service.plan.downloadMbps} / ↑ ${service.plan.uploadMbps} Mbps)`}
            />
            <DetailItem
              label="Precio pactado"
              value={
                <>
                  {formatLempiras(service.agreedPrice)}
                  {service.agreedPrice !== service.plan.price && (
                    <span className="ml-1 opacity-60">
                      (plan: {formatLempiras(service.plan.price)})
                    </span>
                  )}
                </>
              }
            />
            <DetailItem label="Incluye" value={included} />
            <DetailItem
              label="Instalado el"
              value={service.installedAt && formatDay(service.installedAt)}
            />
          </dl>
        </DetailCard>

        <DetailCard title="Conexión">
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
            <DetailItem
              label="Nodo"
              value={
                service.site && (
                  <Link href={`/dashboard/network/${service.site.id}`} className="hover:underline">
                    {service.site.name}
                  </Link>
                )
              }
            />
            <DetailItem label="IP" value={service.ip} />
            <DetailItem
              label="Dirección"
              value={
                <>
                  <p>
                    {address.neighborhood}
                    {address.sector && ` · ${address.sector}`}
                  </p>
                  <p className="opacity-70">
                    {address.municipality.name}, {address.municipality.department.name}
                  </p>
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
                </>
              }
            />
          </dl>
        </DetailCard>
      </div>

      <div className="mt-6">
        <DetailCard
          title={`Equipos asignados (${assigned.length})`}
          action={
            !cancelled && (
              <AssignDeviceDialog
                action={assignDevice.bind(null, service.id)}
                options={deviceOptions}
                trigger={
                  <>
                    <PlusIcon className="size-4" aria-hidden="true" />
                    Asignar equipo
                  </>
                }
                triggerClassName="inline-flex items-center gap-1 rounded-md px-2 py-1 text-sm font-medium text-[#005595] hover:bg-black/10 dark:text-[#11B6F0] dark:hover:bg-white/10"
              />
            )
          }
        >
          {assigned.length === 0 ? (
            <p className="text-sm opacity-70">
              {cancelled
                ? "Servicio cancelado: sus equipos regresaron a bodega."
                : "Todavía no hay equipos asignados."}
            </p>
          ) : (
            <ul className="divide-y divide-black/10 dark:divide-white/10">
              {assigned.map((device) => (
                <li key={device.id} className="flex items-center justify-between gap-3 py-3 text-sm first:pt-0 last:pb-0">
                  <div>
                    <Link href={`/dashboard/equipment/${device.id}/edit`} className="font-medium hover:underline">
                      {device.model.brand} {device.model.model}
                    </Link>
                    <span className="ml-1 opacity-60">· {equipmentTypeLabels[device.model.type]}</span>
                    <p className="opacity-70">
                      Código {device.code} · MAC {device.mac}
                      {device.ip && ` · IP ${device.ip}`}
                    </p>
                  </div>
                  <DeleteButton
                    iconOnly
                    label="Retirar equipo"
                    action={removeDevice.bind(null, device.id)}
                    title="Retirar equipo"
                    description={
                      <p>
                        El equipo <strong>{device.code}</strong> ({device.model.brand} {device.model.model})
                        se quitará de este servicio y volverá a bodega.
                      </p>
                    }
                  />
                </li>
              ))}
            </ul>
          )}
        </DetailCard>
      </div>
    </>
  );
}