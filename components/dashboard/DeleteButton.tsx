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
  description: React.ReactNode; // qué va a pasar y si se puede deshacer
  label?: string; // texto del botón rojo: "Eliminar", "Retirar", "Cancelar contrato"…
  pendingLabel?: string; // mientras trabaja: "Eliminando…"
  dismissLabel?: string; // botón para cerrar sin hacer nada
  icon?: React.ReactNode; // ej. <NoSymbolIcon className="size-5" aria-hidden="true" />; por defecto 🗑
  iconOnly?: boolean; // solo el ícono (para filas de tablas)
};

// Botón rojo + modal de confirmación. Se usa para eliminar, retirar equipos y cancelar contratos.
export default function DeleteButton({
  action,
  title,
  description,
  label = "Eliminar",
  pendingLabel = "Eliminando…",
  dismissLabel = "Cancelar",
  icon = <TrashIcon className="size-5" aria-hidden="true" />,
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
          {icon}
          <span className="sr-only">{label}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-md border border-red-500/50 px-3 py-2 text-sm font-medium text-red-600 hover:bg-red-500/10 dark:text-red-400"
        >
          {icon}
          {label}
        </button>
      )}

      <FormDialog open={open} onClose={close} title={title}>
        <ConfirmForm
          action={action}
          description={description}
          label={label}
          pendingLabel={pendingLabel}
          dismissLabel={dismissLabel}
          onClose={close}
        />
      </FormDialog>
    </>
  );
}

type FormProps = {
  action: () => Promise<{ error?: string }>;
  description: React.ReactNode;
  label: string;
  pendingLabel: string;
  dismissLabel: string;
  onClose: () => void;
};

// Se crea cada vez que se abre el modal: empieza sin errores viejos
function ConfirmForm({ action, description, label, pendingLabel, dismissLabel, onClose }: FormProps) {
  const [state, formAction, pending] = useActionState(async () => {
    const result = await action();
    if (!result.error) onClose(); // terminó sin redirigir (ej. desde una lista): se cierra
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
          {pending ? pendingLabel : label}
        </button>
        <button type="button" onClick={onClose} className={cancelClass}>
          {dismissLabel}
        </button>
      </div>
    </form>
  );
}
