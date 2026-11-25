"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import type { DeviceFormState } from "@/app/(app)/dashboard/equipment/actions";
import { deviceStatusLabels } from "@/lib/format";
import {
  cancelClass,
  FieldError,
  inputClass,
  labelClass,
  submitClass,
} from "@/components/dashboard/FormControls";

export type ModelOption = { id: number; type: "lan" | "tv" | "wan"; brand: string; model: string };
export type SiteOption = { id: number; name: string };

type Props = {
  // createDevice, o updateDevice.bind(null, id) al editar
  action: (state: DeviceFormState, formData: FormData) => Promise<DeviceFormState>;
  initialValues: NonNullable<DeviceFormState["values"]>;
  submitLabel: string;
  models: ModelOption[];
  sites: SiteOption[];
  // Solo al editar un LAN/TV que ya está en casa de un cliente
  installedService?: { id: number; customerName: string } | null;
};

const groupLabels = {
  lan: "LAN — equipo del cliente",
  tv: "TV — cajas",
  wan: "WAN — infraestructura",
} as const;

export default function DeviceForm({
  action,
  initialValues,
  submitLabel,
  models,
  sites,
  installedService,
}: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  const values = state.values ?? initialValues;
  const errors = state.fieldErrors ?? {};

  // Modelo y estado elegidos: deciden si se pide el nodo
  const [modelId, setModelId] = useState(values.modelId ?? "");
  const [status, setStatus] = useState(values.status ?? "in_stock");
  const type = models.find((m) => String(m.id) === modelId)?.type;

  // "Instalado" aquí: WAN (en un nodo) o un LAN/TV que ya está en un servicio
  const canInstall = type === "wan" || !!installedService;
  const showSite = type === "wan" && status === "installed";

  const groups = (["lan", "tv", "wan"] as const)
    .map((t) => ({ type: t, models: models.filter((m) => m.type === t) }))
    .filter((group) => group.models.length > 0);

  return (
    <form action={formAction} className="mt-6 flex max-w-3xl flex-col gap-8">
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-4 text-lg font-semibold">Datos del equipo</legend>

        <div className="sm:col-span-2">
          <label htmlFor="modelId" className={labelClass}>Modelo *</label>
          <select id="modelId" name="modelId" required
            value={modelId} onChange={(e) => setModelId(e.target.value)}
            aria-invalid={!!errors.modelId} className={inputClass}>
            <option value="" disabled>Elige un modelo</option>
            {groups.map((group) => (
              <optgroup key={group.type} label={groupLabels[group.type]}>
                {group.models.map((m) => (
                  <option key={m.id} value={m.id}>{m.brand} {m.model}</option>
                ))}
              </optgroup>
            ))}
          </select>
          <FieldError messages={errors.modelId} />
        </div>

        <div>
          <label htmlFor="code" className={labelClass}>Código *</label>
          <input id="code" name="code" required maxLength={50}
            defaultValue={values.code} aria-invalid={!!errors.code}
            className={inputClass} />
          <FieldError messages={errors.code} />
        </div>

        <div>
          <label htmlFor="mac" className={labelClass}>MAC *</label>
          <input id="mac" name="mac" required maxLength={20} placeholder="AA:BB:CC:DD:EE:FF"
            defaultValue={values.mac} aria-invalid={!!errors.mac}
            className={`${inputClass} font-mono`} />
          <FieldError messages={errors.mac} />
        </div>

        <div>
          <label htmlFor="serialNumber" className={labelClass}>N.º de serie</label>
          <input id="serialNumber" name="serialNumber" maxLength={100}
            defaultValue={values.serialNumber} aria-invalid={!!errors.serialNumber}
            className={inputClass} />
          <FieldError messages={errors.serialNumber} />
        </div>

        <div>
          <label htmlFor="ip" className={labelClass}>IP de gestión</label>
          <input id="ip" name="ip" maxLength={15} placeholder="192.168.1.10" inputMode="decimal"
            defaultValue={values.ip} aria-invalid={!!errors.ip}
            className={inputClass} />
          <FieldError messages={errors.ip} />
        </div>
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-4 text-lg font-semibold">Estado y ubicación</legend>

        <div>
          <label htmlFor="status" className={labelClass}>Estado *</label>
          <select id="status" name="status" required
            value={status} onChange={(e) => setStatus(e.target.value)}
            aria-invalid={!!errors.status} className={inputClass}>
            <option value="in_stock">{deviceStatusLabels.in_stock}</option>
            <option value="installed" disabled={!canInstall}>
              {canInstall ? deviceStatusLabels.installed : "Instalado (se asigna desde Servicios)"}
            </option>
            <option value="damaged">{deviceStatusLabels.damaged}</option>
          </select>
          <FieldError messages={errors.status} />
        </div>

        {showSite && (
          <div>
            <label htmlFor="siteId" className={labelClass}>Nodo *</label>
            <select id="siteId" name="siteId" required
              defaultValue={values.siteId ?? ""} aria-invalid={!!errors.siteId}
              className={inputClass}>
              <option value="" disabled>Elige el nodo</option>
              {sites.map((site) => (
                <option key={site.id} value={site.id}>{site.name}</option>
              ))}
            </select>
            <FieldError messages={errors.siteId} />
          </div>
        )}

        {installedService && type !== "wan" && (
          <p className="text-sm opacity-70 sm:col-span-2">
            Instalado en el servicio N.º {installedService.id} de {installedService.customerName}.
            Para retirarlo, cambia el estado a En bodega o Dañado.
          </p>
        )}

        {!installedService && (type === "lan" || type === "tv") && (
          <p className="text-sm opacity-70 sm:col-span-2">
            Los equipos LAN y TV se marcan como instalados al asignarlos al servicio de un cliente.
          </p>
        )}
      </fieldset>

      {state.error && (
        <p className="text-sm text-red-500" role="alert">{state.error}</p>
      )}

      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending} className={submitClass}>
          {pending ? "Guardando…" : submitLabel}
        </button>
        <Link href="/dashboard/equipment" className={cancelClass}>
          Cancelar
        </Link>
      </div>
    </form>
  );
}