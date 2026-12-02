"use client";

import { startTransition, useActionState } from "react";
import Link from "next/link";
import type { SiteFormState } from "@/app/(app)/dashboard/network/actions";
import type { Locations } from "@/lib/locations";
import LocationPicker from "@/components/dashboard/LocationPicker";
import MunicipalitySelect from "@/components/dashboard/MunicipalitySelect";
import {
  cancelClass,
  FieldError,
  inputClass,
  labelClass,
  submitClass,
} from "@/components/dashboard/FormControls";

type Props = {
  // createSite, o updateSite.bind(null, id) al editar
  action: (state: SiteFormState, formData: FormData) => Promise<SiteFormState>;
  initialValues: NonNullable<SiteFormState["values"]>;
  submitLabel: string;
  cancelHref: string;
  locations: Locations;
};

export default function SiteForm({ action, initialValues, submitLabel, cancelHref, locations }: Props) {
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

  return (
    <form onSubmit={handleSubmit} className="mt-6 flex max-w-3xl flex-col gap-8">
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-4 text-lg font-semibold">Datos del nodo</legend>

        <div className="sm:col-span-2">
          <label htmlFor="name" className={labelClass}>Nombre *</label>
          <input id="name" name="name" required maxLength={100}
            placeholder="Torre Cerro Azul"
            defaultValue={values.name} aria-invalid={!!errors.name}
            className={inputClass} />
          <FieldError messages={errors.name} />
        </div>

        <MunicipalitySelect
          locations={locations}
          defaultDepartmentCode={values.departmentCode}
          defaultMunicipalityCode={values.municipalityCode}
          errors={errors.municipalityCode}
        />

        <div>
          <label htmlFor="sector" className={labelClass}>Sector</label>
          <input id="sector" name="sector" maxLength={100}
            defaultValue={values.sector} aria-invalid={!!errors.sector}
            className={inputClass} />
          <FieldError messages={errors.sector} />
        </div>

        <div>
          <label htmlFor="neighborhood" className={labelClass}>Colonia / barrio / aldea</label>
          <input id="neighborhood" name="neighborhood" maxLength={150}
            defaultValue={values.neighborhood} aria-invalid={!!errors.neighborhood}
            className={inputClass} />
          <FieldError messages={errors.neighborhood} />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="description" className={labelClass}>Descripción</label>
          <textarea id="description" name="description" rows={3} maxLength={1000}
            placeholder="Cómo llegar, acceso, notas…"
            defaultValue={values.description} aria-invalid={!!errors.description}
            className={inputClass} />
          <FieldError messages={errors.description} />
        </div>

        <LocationPicker defaultValue={values.coordinates} errors={errors.coordinates} />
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
