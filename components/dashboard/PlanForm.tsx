"use client";

import { startTransition, useActionState } from "react";
import Link from "next/link";
import type { PlanFormState } from "@/app/(app)/dashboard/plans/actions";
import {
  cancelClass,
  FieldError,
  inputClass,
  labelClass,
  submitClass,
} from "@/components/dashboard/FormControls";

type Props = {
  // createPlan, o updatePlan.bind(null, id) al editar
  action: (state: PlanFormState, formData: FormData) => Promise<PlanFormState>;
  initialValues: NonNullable<PlanFormState["values"]>;
  submitLabel: string;
  isEditing?: boolean; // al editar aparece la casilla "Activo" (al crear, el plan nace activo)
};

export default function PlanForm({ action, initialValues, submitLabel, isEditing = false }: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  // Si hubo error se muestra lo que escribió el usuario; si no, los valores iniciales
  const values = state.values ?? initialValues;
  const errors = state.fieldErrors ?? {};

  // Sin reinicio automático: si el servidor devuelve un error, todos los campos
  // (también los <select>) se quedan como los dejó el usuario
  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => formAction(data));
  }

  return (
    <form onSubmit={handleSubmit} className="mt-6 flex max-w-3xl flex-col gap-8">
      {/* Datos del plan */}
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-4 text-lg font-semibold">Datos del plan</legend>

        <div>
          <label htmlFor="name" className={labelClass}>Nombre *</label>
          <input id="name" name="name" required maxLength={100}
            placeholder="Hogar 20 Mbps"
            defaultValue={values.name} aria-invalid={!!errors.name}
            className={inputClass} />
          <FieldError messages={errors.name} />
        </div>

        <div>
          <label htmlFor="price" className={labelClass}>Precio (L) *</label>
          <input id="price" name="price" type="number" required min={0} max={99999999.99} step={0.01}
            placeholder="650.00"
            defaultValue={values.price} aria-invalid={!!errors.price}
            aria-describedby={isEditing ? "price-help" : undefined}
            className={inputClass} />
          {isEditing && (
            <p id="price-help" className="mt-1 text-xs opacity-70">
              Si cambia, también cambia en los contratos activos y suspendidos que tienen este precio.
              Los de precio especial se quedan igual.
            </p>
          )}
          <FieldError messages={errors.price} />
        </div>

        <div>
          <label htmlFor="downloadMbps" className={labelClass}>Bajada (Mbps) *</label>
          <input id="downloadMbps" name="downloadMbps" type="number" required min={1} step={1}
            defaultValue={values.downloadMbps} aria-invalid={!!errors.downloadMbps}
            className={inputClass} />
          <FieldError messages={errors.downloadMbps} />
        </div>

        <div>
          <label htmlFor="uploadMbps" className={labelClass}>Subida (Mbps) *</label>
          <input id="uploadMbps" name="uploadMbps" type="number" required min={1} step={1}
            defaultValue={values.uploadMbps} aria-invalid={!!errors.uploadMbps}
            className={inputClass} />
          <FieldError messages={errors.uploadMbps} />
        </div>

        {isEditing && (
          <div className="flex items-center gap-2 sm:col-span-2">
            <input id="active" name="active" type="checkbox"
              defaultChecked={values.active === "on"}
              className="size-4 accent-[#005595]" />
            <label htmlFor="active" className="text-sm font-medium">
              Activo (disponible para contratos nuevos)
            </label>
          </div>
        )}
      </fieldset>

      {/* Equipos que incluye el plan (WAN no va aquí: es infraestructura propia) */}
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-4 text-lg font-semibold">Equipos incluidos</legend>
        <p className="-mt-2 text-sm opacity-70 sm:col-span-2">Al menos un equipo LAN o una caja de TV.</p>

        <div>
          <label htmlFor="lanQuantity" className={labelClass}>Equipos LAN *</label>
          <input id="lanQuantity" name="lanQuantity" type="number" required min={0} max={99} step={1}
            defaultValue={values.lanQuantity} aria-invalid={!!errors.lanQuantity}
            className={inputClass} />
          <FieldError messages={errors.lanQuantity} />
        </div>

        <div>
          <label htmlFor="tvQuantity" className={labelClass}>Cajas de TV *</label>
          <input id="tvQuantity" name="tvQuantity" type="number" required min={0} max={99} step={1}
            defaultValue={values.tvQuantity} aria-invalid={!!errors.tvQuantity}
            className={inputClass} />
          <FieldError messages={errors.tvQuantity} />
        </div>
      </fieldset>

      {state.error && (
        <p className="text-sm text-red-500" role="alert">{state.error}</p>
      )}

      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending} className={submitClass}>
          {pending ? "Guardando…" : submitLabel}
        </button>
        <Link href="/dashboard/plans" className={cancelClass}>
          Cancelar
        </Link>
      </div>
    </form>
  );
}
