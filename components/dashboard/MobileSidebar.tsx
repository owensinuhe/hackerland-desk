"use client";

import Link from "next/link";
import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import { XMarkIcon } from "@heroicons/react/24/outline";
import Logo from "@/components/Logo";
import DashboardNavigation from "@/components/dashboard/DashboardNavigation";

type Props = {
  open: boolean;
  onClose: () => void;
};

// Menú lateral para pantallas chicas (en escritorio no existe: lg:hidden)
export default function MobileSidebar({ open, onClose }: Props) {
  return (
    <Dialog open={open} onClose={onClose} className="relative z-50 lg:hidden">
      {/* Fondo oscuro detrás del menú; al tocarlo se cierra */}
      <DialogBackdrop
        transition
        className="fixed inset-0 bg-black/60 transition-opacity duration-300 ease-linear data-closed:opacity-0"
      />

      <div className="fixed inset-0 flex">
        {/* Panel que entra desde la izquierda */}
        <DialogPanel
          transition
          className="flex w-full max-w-xs flex-col border-r border-nav-border bg-nav transition duration-300 ease-in-out data-closed:-translate-x-full"
        >
          {/* Título solo para lectores de pantalla */}
          <DialogTitle className="sr-only">Menú principal</DialogTitle>

          {/* Encabezado: misma altura que la barra superior (h-16) */}
          <div className="flex h-16 shrink-0 items-center justify-between px-4">
            <Link href="/dashboard" onClick={onClose} className="flex items-center gap-2 font-bold">
              <Logo size={28} />
              <span>Hackerland<span className="text-[#11B6F0]">-Desk</span></span>
            </Link>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar menú"
              className="flex h-9 w-9 items-center justify-center rounded-md hover:bg-black/10 dark:hover:bg-white/10"
            >
              <XMarkIcon className="size-6" aria-hidden="true" />
            </button>
          </div>

          {/* Módulos (con scroll si no caben) */}
          <div className="flex-1 overflow-y-auto px-3 pb-4">
            <DashboardNavigation onLinkClick={onClose} />
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  );
}