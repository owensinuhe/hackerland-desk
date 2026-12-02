"use client";

import { startTransition, useActionState, useState } from "react";
import Link from "next/link";
import type { FormState } from "@/lib/form-utils";
import FormDialog from "@/components/dashboard/FormDialog";
import {
  cancelClass,
  FieldError,
  inputClass,
  labelClass,
  submitClass,
} from "@/components/dashboard/FormControls";

export type AssignDeviceState = FormState<"deviceId">;
type Action = (state: AssignDeviceState, formData: FormData) => Promise<AssignDeviceState>;
export type DeviceOption = { id: number; label: string };

type Props = {
  action: Action; // assignDevice.bind(null, contractId) o assignSiteDevice.bind(null, siteId)
  options: DeviceOption[]; // equipos en bodega que se pueden asignar
  title: string; // "Asignar equipo" / "Asignar equipo WAN"
  emptyText: string; // cuando no hay equipos en bodega: "No hay equipos LAN ni TV en bodega."
  trigger: React.ReactNode;
  triggerClassName: string;
};

// Botón + modal para asignar un equipo de bodega (a un contrato o a un nodo)
export default function AssignDeviceDialog({
  action,
  options,
  title,
  emptyText,
  trigger,
  triggerClassName,
}: Props) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={triggerClassName}>
        {trigger}
      </button>

      <FormDialog open={open} onClose={close} title={title}>
        {options.length === 0 ? (
          <p className="text-sm">
            {emptyText}{" "}
            <Link href="/dashboard/equipment/new" className="text-[#005595] underline dark:text-[#11B6F0]">
              Registrar un equipo
            </Link>
          </p>
        ) : (
          <AssignForm action={action} options={options} onClose={close} />
        )}
      </FormDialog>
    </>
  );
}

function AssignForm({
  action,
  options,
  onClose,
}: {
  action: Action;
  options: DeviceOption[];
  onClose: () => void;
}) {
  const [state, formAction, pending] = useActionState(
    async (prev: AssignDeviceState, formData: FormData) => {
      const result = await action(prev, formData);
      if (result.ok) onClose();
      return result;
    },
    {},
  );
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
      <div>
        <label htmlFor="deviceId" className={labelClass}>Equipo en bodega *</label>
        <select id="deviceId" name="deviceId" required
          defaultValue={state.values?.deviceId ?? ""} aria-invalid={!!errors.deviceId}
          className={inputClass}>
          <option value="" disabled>Elige un equipo</option>
          {options.map((o) => (
            <option key={o.id} value={o.id}>{o.label}</option>
          ))}
        </select>
        <FieldError messages={errors.deviceId} />
      </div>

      {state.error && (
        <p className="text-sm text-red-500" role="alert">{state.error}</p>
      )}

      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending} className={submitClass}>
          {pending ? "Asignando…" : "Asignar"}
        </button>
        <button type="button" onClick={onClose} className={cancelClass}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
