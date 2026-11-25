"use client";

import { useActionState } from "react";
import Link from "next/link";
import type { CustomerFormState } from "@/app/(app)/dashboard/customers/actions";
import type { Locations } from "@/lib/locations";
import AddressFields from "@/components/dashboard/AddressFields";
import {
  cancelClass,
  FieldError,
  inputClass,
  labelClass,
  submitClass,
} from "@/components/dashboard/FormControls";

type Props = {
  // createCustomer, o updateCustomer.bind(null, id) al editar
  action: (state: CustomerFormState, formData: FormData) => Promise<CustomerFormState>;
  initialValues: NonNullable<CustomerFormState["values"]>;
  submitLabel: string;
  cancelHref: string;
  // Solo al crear: muestra la sección "Dirección" (la primera dirección del cliente).
  // Al editar no se pasa: las direcciones se manejan con el modal del detalle.
  locations?: Locations;
};

export default function CustomerForm({
  action,
  initialValues,
  submitLabel,
  cancelHref,
  locations,
}: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  // Si hubo error se muestra lo que escribió el usuario; si no, los valores iniciales
  const values = state.values ?? initialValues;
  const errors = state.fieldErrors ?? {};

  return (
    <form action={formAction} className="mt-6 flex max-w-3xl flex-col gap-8">
      {/* Datos del cliente */}
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-4 text-lg font-semibold">Datos del cliente</legend>

        <div>
          <label htmlFor="firstName" className={labelClass}>Nombres *</label>
          <input id="firstName" name="firstName" required maxLength={100}
            defaultValue={values.firstName} aria-invalid={!!errors.firstName}
            className={inputClass} />
          <FieldError messages={errors.firstName} />
        </div>

        <div>
          <label htmlFor="lastName" className={labelClass}>Apellidos *</label>
          <input id="lastName" name="lastName" required maxLength={100}
            defaultValue={values.lastName} aria-invalid={!!errors.lastName}
            className={inputClass} />
          <FieldError messages={errors.lastName} />
        </div>

        <div>
          <label htmlFor="dni" className={labelClass}>DNI</label>
          <input id="dni" name="dni" maxLength={20} placeholder="0501-1990-12345"
            defaultValue={values.dni} aria-invalid={!!errors.dni}
            className={inputClass} />
          <FieldError messages={errors.dni} />
        </div>

        <div>
          <label htmlFor="email" className={labelClass}>Correo</label>
          <input id="email" name="email" type="email" maxLength={255}
            defaultValue={values.email} aria-invalid={!!errors.email}
            className={inputClass} />
          <FieldError messages={errors.email} />
        </div>

        <div>
          <label htmlFor="phone" className={labelClass}>Teléfono *</label>
          <input id="phone" name="phone" type="tel" required maxLength={20}
            defaultValue={values.phone} aria-invalid={!!errors.phone}
            className={inputClass} />
          <FieldError messages={errors.phone} />
        </div>

        <div>
          <label htmlFor="phone2" className={labelClass}>Teléfono 2</label>
          <input id="phone2" name="phone2" type="tel" maxLength={20}
            defaultValue={values.phone2} aria-invalid={!!errors.phone2}
            className={inputClass} />
          <FieldError messages={errors.phone2} />
        </div>
      </fieldset>

      {/* Primera dirección (solo al crear) */}
      {locations && (
        <fieldset className="grid gap-4 sm:grid-cols-2">
          <legend className="mb-4 text-lg font-semibold">Dirección</legend>
          <AddressFields locations={locations} values={values} errors={errors} />
        </fieldset>
      )}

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