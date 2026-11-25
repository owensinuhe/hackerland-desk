import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { asc } from "drizzle-orm";
import { db } from "@/db";
import { equipmentModels, sites } from "@/db/schema/network";
import { requireSession } from "@/lib/session";
import DeviceForm from "@/components/dashboard/DeviceForm";
import { createDevice } from "../actions";

export const metadata: Metadata = {
  title: "Nuevo equipo",
};

export default function NewDevicePage() {
  return (
    <section className="flex flex-1 flex-col p-8">
      <Link href="/dashboard/equipment" className="text-sm opacity-70 hover:underline">
        ← Equipos
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">Nuevo equipo</h1>

      <Suspense fallback={<p className="mt-6 text-sm opacity-70">Cargando formulario…</p>}>
        <NewDeviceForm />
      </Suspense>
    </section>
  );
}

async function NewDeviceForm() {
  await requireSession();

  const [models, siteList] = await Promise.all([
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

  if (models.length === 0) {
    return (
      <p className="mt-6 text-sm">
        Primero registra al menos un modelo en{" "}
        <Link href="/dashboard/equipment/models" className="text-[#005595] underline dark:text-[#11B6F0]">
          Equipos → Modelos
        </Link>
        .
      </p>
    );
  }

  return (
    <DeviceForm
      action={createDevice}
      initialValues={{ status: "in_stock" }}
      submitLabel="Guardar equipo"
      models={models}
      sites={siteList}
    />
  );
}