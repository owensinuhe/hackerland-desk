import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { equipmentModels } from "@/db/schema/network";
import { customerName, deviceStatusLabels, deviceStatusTones } from "@/lib/format";
import { requireSession } from "@/lib/session";
import Badge from "@/components/dashboard/Badge";
import DeviceForm from "@/components/dashboard/DeviceForm";
import { updateDevice } from "../../actions";

export const metadata: Metadata = {
  title: "Editar equipo",
};

type Params = Promise<{ id: string }>;

export default function EditDevicePage({ params }: { params: Params }) {
  return (
    <section className="flex flex-1 flex-col p-8">
      <Link href="/dashboard/equipment" className="text-sm opacity-70 hover:underline">
        ← Equipos
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">Editar equipo</h1>

      <Suspense fallback={<p className="mt-6 text-sm opacity-70">Cargando equipo…</p>}>
        <EditDeviceForm params={params} />
      </Suspense>
    </section>
  );
}

async function EditDeviceForm({ params }: { params: Params }) {
  await requireSession();

  const { id } = await params;
  if (!/^\d{1,9}$/.test(id)) notFound();

  const [device, models] = await Promise.all([
    db.query.devices.findFirst({
      where: (devices, { eq }) => eq(devices.id, Number(id)),
      with: { model: true, site: true, contract: { with: { customer: true } } },
    }),
    db
      .select({
        id: equipmentModels.id,
        type: equipmentModels.type,
        brand: equipmentModels.brand,
        model: equipmentModels.model,
      })
      .from(equipmentModels)
      .orderBy(asc(equipmentModels.brand), asc(equipmentModels.model)),
  ]);
  if (!device) notFound();

  // Instalado: solo modelos del mismo tipo (LAN/TV van en contratos, WAN en nodos)
  const modelOptions =
    device.status === "installed" ? models.filter((m) => m.type === device.model.type) : models;

  const initialValues = {
    modelId: String(device.modelId),
    serialNumber: device.serialNumber,
    mac: device.mac ?? "",
    ip: device.ip ?? "",
  };

  return (
    <>
      <p className="mt-2 flex flex-wrap items-center gap-2 text-sm">
        <Badge tone={deviceStatusTones[device.status]}>{deviceStatusLabels[device.status]}</Badge>
        {device.site && (
          <span className="opacity-70">
            en el nodo{" "}
            <Link href={`/dashboard/network/${device.site.id}`} className="hover:underline">
              {device.site.name}
            </Link>
          </span>
        )}
        {device.contract && (
          <span className="opacity-70">
            en el{" "}
            <Link href={`/dashboard/contracts/${device.contract.id}`} className="hover:underline">
              contrato N.º {device.contract.id}
            </Link>{" "}
            de {customerName(device.contract.customer)}
          </span>
        )}
      </p>

      <DeviceForm
        action={updateDevice.bind(null, device.id)}
        initialValues={initialValues}
        submitLabel="Guardar cambios"
        models={modelOptions}
      />
    </>
  );
}
