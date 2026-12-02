"use client";

import { useState } from "react";
import Link from "next/link";
import { Bars3Icon, ChevronDoubleLeftIcon } from "@heroicons/react/24/outline";
import Logo from "@/components/Logo";
import ThemeToggle from "@/components/ThemeToggle";
import DashboardNavigation from "@/components/dashboard/DashboardNavigation";
import MobileSidebar from "@/components/dashboard/MobileSidebar";
import NotificationPanel from "@/components/dashboard/NotificationPanel";

type Props = {
  children: React.ReactNode;
  userMenu: React.ReactNode; // llega ya armado desde el servidor (necesita la sesión)
};

const iconButtonClass =
  "flex h-9 w-9 items-center justify-center rounded-md hover:bg-black/10 dark:hover:bg-white/10";

export default function DashboardPanel({ children, userMenu }: Props) {
  const [sidebarOpen, setSidebarOpen] = useState(false); // celular: menú que se abre con ☰
  const [desktopSidebar, setDesktopSidebar] = useState(true); // escritorio: siempre empieza visible

  return (
    <div className="flex flex-1">
      {/* Celular: menú lateral que se abre con ☰ */}
      <MobileSidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      {/* Escritorio: barra lateral fija (se puede ocultar) */}
      {desktopSidebar && (
        <aside className="hidden border-r border-nav-border bg-nav lg:fixed lg:inset-y-0 lg:z-40 lg:flex lg:w-64 lg:flex-col">
          <div className="flex h-16 shrink-0 items-center justify-between gap-2 px-4">
            <Link href="/dashboard" className="flex items-center gap-2 font-bold">
              <Logo size={28} />
              <span>Hackerland<span className="text-[#11B6F0]">-Desk</span></span>
            </Link>
            <button
              type="button"
              onClick={() => setDesktopSidebar(false)}
              title="Ocultar menú"
              className={iconButtonClass}
            >
              <ChevronDoubleLeftIcon className="size-5" aria-hidden="true" />
              <span className="sr-only">Ocultar menú</span>
            </button>
          </div>
          <div className="flex-1 overflow-y-auto px-3 pb-4">
            <DashboardNavigation />
          </div>
        </aside>
      )}

      {/* Lado derecho: barra superior + contenido (en escritorio deja espacio a la barra lateral) */}
      <div className={`flex min-w-0 flex-1 flex-col ${desktopSidebar ? "lg:pl-64" : ""}`}>
        <header className="sticky top-0 z-30 border-b border-nav-border bg-nav">
          <div className="flex h-16 items-center gap-2 px-4 sm:px-6">
            {/* Botón ☰ en celular: abre el menú lateral */}
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Abrir menú"
              className={`${iconButtonClass} lg:hidden`}
            >
              <Bars3Icon className="size-6" aria-hidden="true" />
            </button>

            {/* Botón ☰ en escritorio: solo cuando la barra lateral está oculta */}
            {!desktopSidebar && (
              <button
                type="button"
                onClick={() => setDesktopSidebar(true)}
                title="Mostrar menú"
                className={`${iconButtonClass} hidden lg:flex`}
              >
                <Bars3Icon className="size-6" aria-hidden="true" />
                <span className="sr-only">Mostrar menú</span>
              </button>
            )}

            {/* Logo: en celular, y en escritorio cuando la barra lateral está oculta */}
            <Link
              href="/dashboard"
              className={`flex items-center gap-2 font-bold ${desktopSidebar ? "lg:hidden" : ""}`}
            >
              <Logo size={24} />
              <span className="hidden sm:inline">
                Hackerland<span className="text-[#11B6F0]">-Desk</span>
              </span>
            </Link>

            {/* Derecha: notificaciones, tema y usuario */}
            <div className="ml-auto flex items-center gap-1">
              <NotificationPanel />
              <ThemeToggle />
              {userMenu}
            </div>
          </div>
        </header>

        <main className="flex flex-1 flex-col">{children}</main>
      </div>
    </div>
  );
}
