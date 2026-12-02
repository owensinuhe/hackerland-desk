"use client";

import { startTransition, useActionState, useState } from "react";
import Link from "next/link";
import type { ContractFormState } from "@/app/(app)/dashboard/contracts/actions";
import { contractStatusLabels, equipmentTypeLabels, formatLempiras } from "@/lib/format";
import {
  cancelClass,
  FieldError,
  inputClass,
  labelClass,
  submitClass,
} from "@/components/dashboard/FormControls";

export type AddressOption = { id: number; label: string };
export type PlanOption = { id: number; name: string; price: string; active: boolean };
export type SiteOption = { id: number; name: string };
// Equipo LAN/TV en bodega (al crear)
export type StockDevice = { id: number; type: "lan" | "tv" | "wan"; label: string };
// Cuántos LAN y TV incluye un plan
export type PlanSlots = { lan: number; tv: number };

type Slot = { key: string; type: "lan" | "tv"; label: string };

// Un campo por cada equipo del plan: 1 LAN + 2 TV → "Equipo LAN", "Equipo TV 1", "Equipo TV 2"
function planSlotList(slots: PlanSlots | undefined): Slot[] {
  if (!slots) return [];
  return (["lan", "tv"] as const).flatMap((type) =>
    Array.from({ length: slots[type] }, (_, i) => ({
      key: `${type}-${i}`,
      type,
      label: `Equipo ${equipmentTypeLabels[type]}${slots[type] > 1 ? ` ${i + 1}` : ""}`,
    })),
  );
}

type Props = {
  // createContract.bind(null, customerId) o updateContract.bind(null, id)
  action: (state: ContractFormState, formData: FormData) => Promise<ContractFormState>;
  initialValues: NonNullable<ContractFormState["values"]>;
  submitLabel: string;
  cancelHref: string;
  addresses: AddressOption[]; // solo las del cliente
  plans: PlanOption[];
  sites: SiteOption[];
  // Al crear: LAN/TV en bodega y los equipos de cada plan (al menos uno es obligatorio).
  // Al editar no se pasan: los equipos se manejan desde la ficha, y aparece el estado.
  devices?: StockDevice[];
  planSlots?: Record<string, PlanSlots>; // por id del plan
};

export default function ContractForm({
  action,
  initialValues,
  submitLabel,
  cancelHref,
  addresses,
  plans,
  sites,
  devices,
  planSlots,
}: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  const values = state.values ?? initialValues;
  const errors = state.fieldErrors ?? {};
  const isNew = !!devices;

  // Sin reinicio automático: si el servidor devuelve un error, todos los campos
  // (también los <select>) se quedan como los dejó el usuario
  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => formAction(data));
  }

  // Al elegir plan, el precio toma el del plan (se puede cambiar: precio especial)
  // y aparecen los campos de sus equipos
  const [price, setPrice] = useState(values.price ?? "");
  const [planId, setPlanId] = useState(values.planId ?? "");
  function handlePlanChange(newPlanId: string) {
    setPlanId(newPlanId);
    const plan = plans.find((p) => String(p.id) === newPlanId);
    if (plan) setPrice(plan.price);
  }

  // Equipo elegido en cada campo (clave del campo → id del equipo). Si se cambia
  // de plan, se conserva lo elegido en los campos que el nuevo plan también tiene.
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const slots = planSlotList(planSlots?.[planId]);
  // Lo que se envía: "12,15" (solo los campos con equipo)
  const deviceIds = slots.map((s) => chosen[s.key]).filter(Boolean).join(",");

  // Equipos para un campo: los de su tipo, sin los ya elegidos en otro campo
  function optionsFor(slot: Slot) {
    const taken = new Set(slots.filter((s) => s.key !== slot.key).map((s) => chosen[s.key]));
    return (devices ?? []).filter((d) => d.type === slot.type && !taken.has(String(d.id)));
  }

  return (
    <form onSubmit={handleSubmit} className="mt-6 flex max-w-3xl flex-col gap-8">
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-4 text-lg font-semibold">Contrato</legend>

        <div className="sm:col-span-2">
          <label htmlFor="addressId" className={labelClass}>Dirección *</label>
          <select id="addressId" name="addressId" required
            defaultValue={values.addressId ?? ""} aria-invalid={!!errors.addressId}
            className={inputClass}>
            <option value="" disabled>Elige la dirección</option>
            {addresses.map((a) => (
              <option key={a.id} value={a.id}>{a.label}</option>
            ))}
          </select>
          <FieldError messages={errors.addressId} />
        </div>

        <div>
          <label htmlFor="planId" className={labelClass}>Plan *</label>
          <select id="planId" name="planId" required
            defaultValue={values.planId ?? ""}
            onChange={(e) => handlePlanChange(e.target.value)}
            aria-invalid={!!errors.planId} className={inputClass}>
            <option value="" disabled>Elige el plan</option>
            {plans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} — {formatLempiras(p.price)}
                {!p.active && " (ya no disponible)"}
              </option>
            ))}
          </select>
          <FieldError messages={errors.planId} />
        </div>

        <div>
          <label htmlFor="price" className={labelClass}>Precio (L) *</label>
          <input id="price" name="price" type="number" required min={0} max={99999999.99} step={0.01}
            value={price} onChange={(e) => setPrice(e.target.value)}
            aria-invalid={!!errors.price} className={inputClass} />
          <FieldError messages={errors.price} />
        </div>

        {!isNew && (
          <div className="sm:col-span-2">
            <label htmlFor="status" className={labelClass}>Estado *</label>
            <select id="status" name="status" required
              defaultValue={values.status ?? "active"} aria-invalid={!!errors.status}
              aria-describedby="status-help" className={`${inputClass} sm:max-w-xs`}>
              <option value="active">{contractStatusLabels.active}</option>
              <option value="suspended">{contractStatusLabels.suspended}</option>
            </select>
            <p id="status-help" className="mt-1 text-xs opacity-70">
              Para cancelar el contrato usa el botón Cancelar de la ficha.
            </p>
            <FieldError messages={errors.status} />
          </div>
        )}
      </fieldset>

      {/* Equipos del plan (solo al crear) */}
      {isNew && (
        <fieldset className="grid gap-4 sm:grid-cols-2">
          <legend className="mb-4 text-lg font-semibold">Equipos</legend>
          <input type="hidden" name="deviceIds" value={deviceIds} />

          {slots.length === 0 ? (
            <p className="text-sm opacity-70 sm:col-span-2">Elige un plan para asignar sus equipos.</p>
          ) : (
            slots.map((slot) => {
              const options = optionsFor(slot);
              return (
                <div key={slot.key}>
                  <label htmlFor={`device-${slot.key}`} className={labelClass}>{slot.label}</label>
                  <select id={`device-${slot.key}`}
                    value={chosen[slot.key] ?? ""}
                    onChange={(e) => setChosen((prev) => ({ ...prev, [slot.key]: e.target.value }))}
                    disabled={options.length === 0 && !chosen[slot.key]}
                    aria-invalid={!!errors.deviceIds} className={inputClass}>
                    <option value="">
                      {options.length === 0 ? "No hay en bodega" : "Sin equipo por ahora"}
                    </option>
                    {options.map((d) => (
                      <option key={d.id} value={d.id}>{d.label}</option>
                    ))}
                  </select>
                </div>
              );
            })
          )}

          <div className="sm:col-span-2">
            <p className="text-xs opacity-70">
              Elige al menos uno. Los que falten se asignan después desde la ficha del contrato.
            </p>
            <FieldError messages={errors.deviceIds} />
          </div>
        </fieldset>
      )}

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-4 text-lg font-semibold">Conexión</legend>

        <div>
          <label htmlFor="siteId" className={labelClass}>Nodo</label>
          <select id="siteId" name="siteId"
            defaultValue={values.siteId ?? ""} aria-invalid={!!errors.siteId}
            className={inputClass}>
            <option value="">Sin nodo asignado</option>
            {sites.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
          <FieldError messages={errors.siteId} />
        </div>

        <div>
          <label htmlFor="ip" className={labelClass}>IP</label>
          <input id="ip" name="ip" maxLength={15} placeholder="10.10.1.25" inputMode="decimal"
            defaultValue={values.ip} aria-invalid={!!errors.ip}
            className={inputClass} />
          <FieldError messages={errors.ip} />
        </div>

        <div>
          <label htmlFor="installedAt" className={labelClass}>Fecha de instalación</label>
          <input id="installedAt" name="installedAt" type="date"
            defaultValue={values.installedAt} aria-invalid={!!errors.installedAt}
            className={inputClass} />
          <FieldError messages={errors.installedAt} />
        </div>
      </fieldset>

      {state.error && (
        <p className="text-sm text-red-500" role="alert">{state.error}</p>
      )}

      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending} className={submitClass}>
          {pending ? "Guardando…" : submitLabel}
        </button>
        <Link href={cancelHref} className={cancelClass}>
          Cancelar
        </Link>
      </div>
    </form>
  );
}
