"use client";

import { useActionState } from "react";
import Link from "next/link";
import type { SiteFormState } from "@/app/(app)/dashboard/network/actions";
import type { Locations } from "@/lib/locations";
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

  return (
    <form action={formAction} className="mt-6 flex max-w-3xl flex-col gap-8">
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

        <div className="sm:col-span-2">
          <label htmlFor="description" className={labelClass}>Descripción</label>
          <textarea id="description" name="description" rows={3} maxLength={1000}
            placeholder="Cómo llegar, acceso, notas…"
            defaultValue={values.description} aria-invalid={!!errors.description}
            className={inputClass} />
          <FieldError messages={errors.description} />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="coordinates" className={labelClass}>Coordenadas</label>
          <input id="coordinates" name="coordinates" maxLength={60}
            placeholder="15.50417, -88.02500"
            defaultValue={values.coordinates} aria-invalid={!!errors.coordinates}
            aria-describedby="coordinates-help"
            className={inputClass} />
          <p id="coordinates-help" className="mt-1 text-xs opacity-70">
            Opcional. En Google Maps, haz clic derecho sobre la torre y luego clic en los números para copiarlos.
          </p>
          <FieldError messages={errors.coordinates} />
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