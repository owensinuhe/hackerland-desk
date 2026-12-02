import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { and, eq, inArray } from "drizzle-orm";
import {
  ArchiveBoxXMarkIcon,
  ArrowUturnLeftIcon,
  MapPinIcon,
  NoSymbolIcon,
  PencilSquareIcon,
  PlusIcon,
} from "@heroicons/react/24/outline";
import { db } from "@/db";
import { devices } from "@/db/schema/devices";
import { equipmentModels } from "@/db/schema/network";
import { mapsUrl } from "@/lib/coordinates";
import {
  contractStatusLabels,
  contractStatusTones,
  customerName,
  equipmentTypeLabels,
  formatDate,
  formatDay,
  formatLempiras,
} from "@/lib/format";
import { requireSession } from "@/lib/session";
import AssignDeviceDialog from "@/components/dashboard/AssignDeviceDialog";
import Badge from "@/components/dashboard/Badge";
import DeleteButton from "@/components/dashboard/DeleteButton";
import DetailCard, { DetailItem } from "@/components/dashboard/DetailCard";
import { assignDevice, cancelContract, removeDevice } from "../actions";

export const metadata: Metadata = {
  title: "Contrato",
};

type Params = Promise<{ id: string }>;

export default function ContractPage({ params }: { params: Params }) {
  return (
    <section className="flex flex-1 flex-col p-8">
      <Link href="/dashboard/contracts" className="text-sm opacity-70 hover:underline">
        ← Contratos
      </Link>

      <Suspense fallback={<p className="mt-6 text-sm opacity-70">Cargando contrato…</p>}>
        <ContractDetail params={params} />
      </Suspense>
    </section>
  );
}

async function ContractDetail({ params }: { params: Params }) {
  await requireSession();

  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) notFound();
  const contractId = Number(id);

  const [contract, assigned, inStock] = await Promise.all([
    db.query.contracts.findFirst({
      where: (contracts, { eq }) => eq(contracts.id, contractId),
      with: {
        customer: true,
        plan: { with: { equipment: true } },
        address: { with: { municipality: { with: { department: true } } } },
        site: true,
      },
    }),
    // Equipos asignados a este contrato
    db.query.devices.findMany({
      where: eq(devices.contractId, contractId),
      orderBy: (devices, { asc }) => [asc(devices.serialNumber)],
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
      orderBy: (devices, { asc }) => [asc(devices.serialNumber)],
      with: { model: true },
    }),
  ]);
  if (!contract) notFound();

  const name = customerName(contract.customer);
  const address = contract.address;
  const included = contract.plan.equipment
    .map((item) => `${item.quantity} ${equipmentTypeLabels[item.type]}`)
    .join(" · ");
  const cancelled = contract.status === "cancelled";
  // Un contrato vigente no se queda sin equipos: el último no se puede retirar
  const lastDevice = !cancelled && assigned.length === 1;

  const deviceOptions = inStock.map((d) => ({
    id: d.id,
    label: `${equipmentTypeLabels[d.model.type]} · ${d.model.brand} ${d.model.model} — serie ${d.serialNumber}`,
  }));

  return (
    <>
      {/* Encabezado */}
      <div className="mt-2 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold">Contrato N.º {contract.id}</h1>
            <Badge tone={contractStatusTones[contract.status]}>
              {contractStatusLabels[contract.status]}
            </Badge>
          </div>
          <p className="mt-1 text-sm opacity-70">
            <Link href={`/dashboard/customers/${contract.customer.id}`} className="hover:underline">
              {name}
            </Link>{" "}
            · registrado el {formatDate(contract.createdAt)}
          </p>
        </div>

        {/* Cancelado es final: no se edita ni se reactiva */}
        {!cancelled && (
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href={`/dashboard/contracts/${contract.id}/edit`}
              className="inline-flex items-center gap-1.5 rounded-md bg-[#005595] px-3 py-2 text-sm font-medium text-white hover:bg-[#004477]"
            >
              <PencilSquareIcon className="size-5" aria-hidden="true" />
              Editar
            </Link>
            <DeleteButton
              icon={<NoSymbolIcon className="size-5" aria-hidden="true" />}
              label="Cancelar contrato"
              pendingLabel="Cancelando…"
              dismissLabel="Volver"
              action={cancelContract.bind(null, contract.id)}
              title="Cancelar contrato"
              description={
                <p>
                  El contrato <strong>N.º {contract.id}</strong> de {name} quedará cancelado: sus
                  equipos vuelven a bodega y la IP queda libre. Es definitivo: no se puede editar ni
                  reactivar (si el cliente vuelve, se le crea un contrato nuevo).
                </p>
              }
            />
          </div>
        )}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <DetailCard title="Contrato">
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
            <DetailItem
              label="Plan"
              value={`${contract.plan.name} (↓ ${contract.plan.downloadMbps} / ↑ ${contract.plan.uploadMbps} Mbps)`}
            />
            <DetailItem
              label="Precio"
              value={
                <>
                  {formatLempiras(contract.price)}
                  {Number(contract.price) !== Number(contract.plan.price) && (
                    <span className="ml-1 opacity-60">
                      (plan: {formatLempiras(contract.plan.price)})
                    </span>
                  )}
                </>
              }
            />
            <DetailItem label="Plan incluye" value={included} />
            <DetailItem
              label="Instalado el"
              value={contract.installedAt && formatDay(contract.installedAt)}
            />
          </dl>
        </DetailCard>

        <DetailCard title="Conexión">
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
            <DetailItem
              label="Nodo"
              value={
                contract.site && (
                  <Link href={`/dashboard/network/${contract.site.id}`} className="hover:underline">
                    {contract.site.name}
                  </Link>
                )
              }
            />
            <DetailItem label="IP" value={contract.ip} />
            <DetailItem
              label="Dirección"
              value={
                <>
                  <p>
                    {address.sector && `${address.sector} · `}
                    {address.neighborhood}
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
                action={assignDevice.bind(null, contract.id)}
                options={deviceOptions}
                title="Asignar equipo"
                emptyText="No hay equipos LAN ni TV en bodega."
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
                ? "Contrato cancelado: sus equipos regresaron a bodega."
                : "Todavía no hay equipos asignados."}
            </p>
          ) : (
            <>
              <ul className="divide-y divide-black/10 dark:divide-white/10">
                {assigned.map((device) => (
                  <li key={device.id} className="flex items-center justify-between gap-3 py-3 text-sm first:pt-0 last:pb-0">
                    <div>
                      <Link href={`/dashboard/equipment/${device.id}/edit`} className="font-medium hover:underline">
                        {device.model.brand} {device.model.model}
                      </Link>
                      <span className="ml-1 opacity-60">· {equipmentTypeLabels[device.model.type]}</span>
                      <p className="opacity-70">
                        Serie {device.serialNumber}
                        {device.mac && ` · MAC ${device.mac}`}
                        {device.ip && ` · IP ${device.ip}`}
                      </p>
                    </div>
                    {!lastDevice && (
                      <div className="flex shrink-0 items-center gap-1">
                        {/* Está bueno (ej. se cambia por uno de mayor alcance) */}
                        <DeleteButton
                          iconOnly
                          icon={<ArrowUturnLeftIcon className="size-5" aria-hidden="true" />}
                          label="Devolver a bodega"
                          pendingLabel="Devolviendo…"
                          dismissLabel="Volver"
                          action={removeDevice.bind(null, device.id, "in_stock")}
                          title="Devolver a bodega"
                          description={
                            <p>
                              El equipo <strong>{device.model.brand} {device.model.model}</strong> (serie{" "}
                              {device.serialNumber}) se quitará de este contrato y volverá a bodega,
                              disponible para otro contrato.
                            </p>
                          }
                        />
                        {/* Dañado */}
                        <DeleteButton
                          iconOnly
                          icon={<ArchiveBoxXMarkIcon className="size-5" aria-hidden="true" />}
                          label="Retirar"
                          pendingLabel="Retirando…"
                          dismissLabel="Volver"
                          action={removeDevice.bind(null, device.id, "retired")}
                          title="Retirar equipo"
                          description={
                            <p>
                              El equipo <strong>{device.model.brand} {device.model.model}</strong> (serie{" "}
                              {device.serialNumber}) se quitará de este contrato y quedará como{" "}
                              <strong>Retirado</strong>: sigue en el inventario, pero ya no se puede asignar.
                            </p>
                          }
                        />
                      </div>
                    )}
                  </li>
                ))}
              </ul>
              {lastDevice && (
                <p className="mt-3 text-xs opacity-70">
                  Es el único equipo del contrato. Para cambiarlo, asigna primero el nuevo y luego quita este
                  (a bodega o retirado).
                </p>
              )}
            </>
          )}
        </DetailCard>
      </div>
    </>
  );
}
