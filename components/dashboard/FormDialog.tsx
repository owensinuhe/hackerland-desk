"use client";

import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import { XMarkIcon } from "@heroicons/react/24/outline";

type Props = {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode; // el formulario
};

// Modal genérico para formularios cortos (dirección, modelo de equipo, comentar ticket…).
// Al cerrarse, Headless UI desmonta el contenido: cada vez que se abre, el formulario empieza limpio.
export default function FormDialog({ open, onClose, title, children }: Props) {
  return (
    <Dialog open={open} onClose={onClose} className="relative z-50">
      {/* Fondo oscuro; al tocarlo se cierra */}
      <DialogBackdrop
        transition
        className="fixed inset-0 bg-black/60 transition-opacity duration-200 data-closed:opacity-0"
      />

      {/* En celular aparece arriba y con scroll; en escritorio, centrado */}
      <div className="fixed inset-0 flex w-screen items-start justify-center overflow-y-auto p-4 sm:items-center">
        <DialogPanel
          transition
          className="w-full max-w-2xl rounded-lg border border-black/10 bg-background p-6 text-foreground shadow-xl transition duration-200 data-closed:scale-95 data-closed:opacity-0 dark:border-white/10"
        >
          <div className="mb-4 flex items-center justify-between gap-4">
            <DialogTitle className="text-lg font-semibold">{title}</DialogTitle>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar"
              className="flex h-9 w-9 items-center justify-center rounded-md hover:bg-black/10 dark:hover:bg-white/10"
            >
              <XMarkIcon className="size-5" aria-hidden="true" />
            </button>
          </div>

          {children}
        </DialogPanel>
      </div>
    </Dialog>
  );
}