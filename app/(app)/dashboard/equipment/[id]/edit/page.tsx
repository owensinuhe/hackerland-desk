import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { equipmentModels, sites } from "@/db/schema/network";
import { requireSession } from "@/lib/session";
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

  const [device, models, siteList] = await Promise.all([
    db.query.devices.findFirst({
      where: (devices, { eq }) => eq(devices.id, Number(id)),
      with: { service: { with: { customer: true } } },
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
    db.select({ id: sites.id, name: sites.name }).from(sites).orderBy(asc(sites.name)),
  ]);
  if (!device) notFound();

  const initialValues = {
    modelId: String(device.modelId),
    code: device.code,
    mac: device.mac,
    serialNumber: device.serialNumber ?? "",
    ip: device.ip ?? "",
    status: device.status,
    siteId: device.siteId ? String(device.siteId) : "",
  };

  const installedService = device.service
    ? {
        id: device.service.id,
        customerName: `${device.service.customer.firstName} ${device.service.customer.lastName}`,
      }
    : null;

  return (
    <DeviceForm
      action={updateDevice.bind(null, device.id)}
      initialValues={initialValues}
      submitLabel="Guardar cambios"
      models={models}
      sites={siteList}
      installedService={installedService}
    />
  );
}