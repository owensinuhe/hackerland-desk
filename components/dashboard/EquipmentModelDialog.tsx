"use client";

import { startTransition, useActionState, useState } from "react";
import type { EquipmentModelFormState } from "@/app/(app)/dashboard/equipment/actions";
import FormDialog from "@/components/dashboard/FormDialog";
import {
  cancelClass,
  FieldError,
  inputClass,
  labelClass,
  submitClass,
} from "@/components/dashboard/FormControls";

type Action = (state: EquipmentModelFormState, formData: FormData) => Promise<EquipmentModelFormState>;

type Props = {
  // createModel, o updateModel.bind(null, id)
  action: Action;
  initialValues: NonNullable<EquipmentModelFormState["values"]>;
  title: string;
  trigger: React.ReactNode;
  triggerClassName: string;
};

// Botón + modal con el formulario de modelo de equipo
export default function EquipmentModelDialog({ trigger, triggerClassName, title, ...formProps }: Props) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={triggerClassName}>
        {trigger}
      </button>

      <FormDialog open={open} onClose={close} title={title}>
        <ModelForm {...formProps} onClose={close} />
      </FormDialog>
    </>
  );
}

type FormProps = {
  action: Action;
  initialValues: NonNullable<EquipmentModelFormState["values"]>;
  onClose: () => void;
};

function ModelForm({ action, initialValues, onClose }: FormProps) {
  const [state, formAction, pending] = useActionState(
    async (prev: EquipmentModelFormState, formData: FormData) => {
      const result = await action(prev, formData);
      if (result.ok) onClose();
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
        <div className="sm:col-span-2">
          <label htmlFor="type" className={labelClass}>Tipo *</label>
          <select id="type" name="type" required
            defaultValue={values.type ?? ""} aria-invalid={!!errors.type}
            className={inputClass}>
            <option value="" disabled>Elige el tipo</option>
            <option value="lan">LAN — equipo del cliente (router, ONU, antena)</option>
            <option value="tv">TV — caja de TV</option>
            <option value="wan">WAN — infraestructura en nodos</option>
          </select>
          <FieldError messages={errors.type} />
        </div>

        <div>
          <label htmlFor="brand" className={labelClass}>Marca *</label>
          <input id="brand" name="brand" required maxLength={100} placeholder="MikroTik"
            defaultValue={values.brand} aria-invalid={!!errors.brand}
            className={inputClass} />
          <FieldError messages={errors.brand} />
        </div>

        <div>
          <label htmlFor="model" className={labelClass}>Modelo *</label>
          <input id="model" name="model" required maxLength={100} placeholder="hAP ax2"
            defaultValue={values.model} aria-invalid={!!errors.model}
            className={inputClass} />
          <FieldError messages={errors.model} />
        </div>
      </div>

      {state.error && (
        <p className="text-sm text-red-500" role="alert">{state.error}</p>
      )}

      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending} className={submitClass}>
          {pending ? "Guardando…" : "Guardar modelo"}
        </button>
        <button type="button" onClick={onClose} className={cancelClass}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
