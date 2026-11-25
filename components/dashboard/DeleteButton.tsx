"use client";

import { useActionState, useState } from "react";
import { TrashIcon } from "@heroicons/react/24/outline";
import FormDialog from "@/components/dashboard/FormDialog";
import { cancelClass } from "@/components/dashboard/FormControls";

type Props = {
  // ej. deleteCustomer.bind(null, id). Si redirige, se va de la página;
  // si devuelve {} (sin error), el modal se cierra; si devuelve { error }, lo muestra.
  action: () => Promise<{ error?: string }>;
  title: string; // "Eliminar cliente"
  description: React.ReactNode; // qué se va a borrar y que no se puede deshacer
  label?: string;
  iconOnly?: boolean; // solo el ícono 🗑 (para filas de tablas)
};

// Botón + modal de confirmación. Se reutiliza en Clientes, Nodos y Modelos de equipo.
export default function DeleteButton({
  action,
  title,
  description,
  label = "Eliminar",
  iconOnly = false,
}: Props) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <>
      {iconOnly ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          title={label}
          className="rounded-md p-1.5 text-red-600 opacity-70 hover:bg-red-500/10 hover:opacity-100 dark:text-red-400"
        >
          <TrashIcon className="size-5" aria-hidden="true" />
          <span className="sr-only">{label}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-md border border-red-500/50 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-500/10 dark:text-red-400"
        >
          <TrashIcon className="size-5" aria-hidden="true" />
          {label}
        </button>
      )}

      <FormDialog open={open} onClose={close} title={title}>
        <ConfirmForm action={action} description={description} label={label} onClose={close} />
      </FormDialog>
    </>
  );
}

type FormProps = {
  action: () => Promise<{ error?: string }>;
  description: React.ReactNode;
  label: string;
  onClose: () => void;
};

// Se crea cada vez que se abre el modal: empieza sin errores viejos
function ConfirmForm({ action, description, label, onClose }: FormProps) {
  const [state, formAction, pending] = useActionState(async (_prev: { error?: string }) => {
    const result = await action();
    if (!result.error) onClose(); // se borró sin redirigir (ej. modelos): se cierra
    return result;
  }, {});

  return (
    <form action={formAction} className="flex flex-col gap-6">
      <div className="text-sm">{description}</div>

      {state.error && (
        <p className="text-sm text-red-500" role="alert">{state.error}</p>
      )}

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:opacity-60"
        >
          {pending ? "Eliminando…" : label}
        </button>
        <button type="button" onClick={onClose} className={cancelClass}>
          Cancelar
        </button>
      </div>
    </form>
  );
}