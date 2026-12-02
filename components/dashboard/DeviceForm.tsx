"use client";

import { startTransition, useActionState } from "react";
import Link from "next/link";
import type { DeviceFormState } from "@/app/(app)/dashboard/equipment/actions";
import {
  cancelClass,
  FieldError,
  inputClass,
  labelClass,
  submitClass,
} from "@/components/dashboard/FormControls";

export type ModelOption = { id: number; type: "lan" | "tv" | "wan"; brand: string; model: string };

type Props = {
  // createDevice, o updateDevice.bind(null, id) al editar
  action: (state: DeviceFormState, formData: FormData) => Promise<DeviceFormState>;
  initialValues: NonNullable<DeviceFormState["values"]>;
  submitLabel: string;
  models: ModelOption[];
};

const groupLabels = {
  lan: "LAN — equipo del cliente",
  tv: "TV — cajas",
  wan: "WAN — infraestructura",
} as const;

// Sin estado: todo equipo nace en bodega; se instala desde un contrato o un nodo
export default function DeviceForm({ action, initialValues, submitLabel, models }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  const values = state.values ?? initialValues;
  const errors = state.fieldErrors ?? {};

  // Sin reinicio automático: si el servidor devuelve un error, todos los campos
  // (también los <select>) se quedan como los dejó el usuario
  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => formAction(data));
  }

  const groups = (["lan", "tv", "wan"] as const)
    .map((t) => ({ type: t, models: models.filter((m) => m.type === t) }))
    .filter((group) => group.models.length > 0);

  return (
    <form onSubmit={handleSubmit} className="mt-6 flex max-w-3xl flex-col gap-8">
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-4 text-lg font-semibold">Datos del equipo</legend>

        <div className="sm:col-span-2">
          <label htmlFor="modelId" className={labelClass}>Modelo *</label>
          <select id="modelId" name="modelId" required
            defaultValue={values.modelId ?? ""}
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

        <div className="sm:col-span-2">
          <label htmlFor="serialNumber" className={labelClass}>N.º de serie *</label>
          <input id="serialNumber" name="serialNumber" required maxLength={100}
            defaultValue={values.serialNumber} aria-invalid={!!errors.serialNumber}
            className={inputClass} />
          <FieldError messages={errors.serialNumber} />
        </div>

        <div>
          <label htmlFor="mac" className={labelClass}>MAC principal</label>
          <input id="mac" name="mac" maxLength={20} placeholder="AA:BB:CC:DD:EE:FF"
            defaultValue={values.mac} aria-invalid={!!errors.mac}
            className={`${inputClass} font-mono`} />
          <FieldError messages={errors.mac} />
        </div>

        <div>
          <label htmlFor="ip" className={labelClass}>IP de gestión</label>
          <input id="ip" name="ip" maxLength={15} placeholder="192.168.1.10" inputMode="decimal"
            defaultValue={values.ip} aria-invalid={!!errors.ip}
            className={inputClass} />
          <FieldError messages={errors.ip} />
        </div>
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
