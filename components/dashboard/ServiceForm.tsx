"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import type { ServiceFormState } from "@/app/(app)/dashboard/services/actions";
import { formatLempiras, serviceStatusLabels } from "@/lib/format";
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

type Props = {
  // createService.bind(null, customerId) o updateService.bind(null, id)
  action: (state: ServiceFormState, formData: FormData) => Promise<ServiceFormState>;
  initialValues: NonNullable<ServiceFormState["values"]>;
  submitLabel: string;
  cancelHref: string;
  addresses: AddressOption[]; // solo las del cliente
  plans: PlanOption[];
  sites: SiteOption[];
  showStatus: boolean; // al crear no: todo servicio nace "Activo"
};

export default function ServiceForm({
  action,
  initialValues,
  submitLabel,
  cancelHref,
  addresses,
  plans,
  sites,
  showStatus,
}: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  const values = state.values ?? initialValues;
  const errors = state.fieldErrors ?? {};

  // Al elegir plan, el precio pactado toma el del plan (se puede cambiar: descuentos)
  const [price, setPrice] = useState(values.agreedPrice ?? "");
  function handlePlanChange(planId: string) {
    const plan = plans.find((p) => String(p.id) === planId);
    if (plan) setPrice(plan.price);
  }

  return (
    <form action={formAction} className="mt-6 flex max-w-3xl flex-col gap-8">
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
                {!p.active && " (ya no se ofrece)"}
              </option>
            ))}
          </select>
          <FieldError messages={errors.planId} />
        </div>

        <div>
          <label htmlFor="agreedPrice" className={labelClass}>Precio pactado (L) *</label>
          <input id="agreedPrice" name="agreedPrice" required inputMode="decimal" maxLength={11}
            value={price} onChange={(e) => setPrice(e.target.value)}
            aria-invalid={!!errors.agreedPrice} className={inputClass} />
          <FieldError messages={errors.agreedPrice} />
        </div>

        {showStatus ? (
          <div className="sm:col-span-2">
            <label htmlFor="status" className={labelClass}>Estado *</label>
            <select id="status" name="status" required
              defaultValue={values.status ?? "active"} aria-invalid={!!errors.status}
              className={`${inputClass} sm:max-w-xs`}>
              <option value="active">{serviceStatusLabels.active}</option>
              <option value="suspended">{serviceStatusLabels.suspended}</option>
              <option value="cancelled">{serviceStatusLabels.cancelled}</option>
            </select>
            <p className="mt-1 text-xs opacity-70">
              Al cancelar, los equipos asignados vuelven a bodega y la IP queda libre.
            </p>
            <FieldError messages={errors.status} />
          </div>
        ) : (
          <input type="hidden" name="status" value="active" />
        )}
      </fieldset>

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