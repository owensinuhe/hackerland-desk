"use client";

import { startTransition, useActionState, useState } from "react";
import type { AddressFormState } from "@/app/(app)/dashboard/customers/actions";
import type { Locations } from "@/lib/locations";
import AddressFields from "@/components/dashboard/AddressFields";
import FormDialog from "@/components/dashboard/FormDialog";
import { cancelClass, submitClass } from "@/components/dashboard/FormControls";

type Action = (state: AddressFormState, formData: FormData) => Promise<AddressFormState>;

type Props = {
  // createAddress.bind(null, customerId) o updateAddress.bind(null, addressId)
  action: Action;
  initialValues: NonNullable<AddressFormState["values"]>;
  locations: Locations;
  title: string; // "Agregar dirección" / "Editar dirección"
  trigger: React.ReactNode; // contenido del botón que abre el modal
  triggerClassName: string;
};

// Botón + modal con el formulario de dirección
export default function AddressDialog({ trigger, triggerClassName, title, ...formProps }: Props) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={triggerClassName}>
        {trigger}
      </button>

      <FormDialog open={open} onClose={close} title={title}>
        <AddressForm {...formProps} onClose={close} />
      </FormDialog>
    </>
  );
}

type FormProps = {
  action: Action;
  initialValues: NonNullable<AddressFormState["values"]>;
  locations: Locations;
  onClose: () => void;
};

// Vive dentro del modal: se crea cada vez que se abre, así empieza sin errores viejos
function AddressForm({ action, initialValues, locations, onClose }: FormProps) {
  const [state, formAction, pending] = useActionState(
    async (prev: AddressFormState, formData: FormData) => {
      const result = await action(prev, formData);
      if (result.ok) onClose(); // guardado: se cierra (refresh() ya actualizó el detalle)
      return result;
    },
    {},
  );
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
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <AddressFields locations={locations} values={values} errors={errors} />
      </div>

      {state.error && (
        <p className="text-sm text-red-500" role="alert">{state.error}</p>
      )}

      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending} className={submitClass}>
          {pending ? "Guardando…" : "Guardar dirección"}
        </button>
        <button type="button" onClick={onClose} className={cancelClass}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
