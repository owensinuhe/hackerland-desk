"use client";

import { useTransition } from "react";
import Link from "next/link";
import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import {
  ArrowRightStartOnRectangleIcon,
  ChevronDownIcon,
  KeyIcon,
  ShieldCheckIcon,
} from "@heroicons/react/24/outline";
import { logout } from "@/app/(app)/actions";

// Nombre visible de cada rol (si llega uno que no está aquí, se muestra tal cual)
const roleLabels: Record<string, string> = {
  admin: "Administrador",
  supervisor: "Supervisor",
  tecnico: "Técnico",
  user: "Usuario",
};

// "Owen Sinuhé" → "OS"; "Administrador" → "A"
function getInitials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
}

// Estilo compartido por las opciones normales del menú
const itemClass =
  "flex w-full items-center gap-2 px-4 py-2 text-sm data-focus:bg-black/10 dark:data-focus:bg-white/10";

type Props = {
  name: string;
  role?: string | null;
};

export default function UserMenu({ name, role }: Props) {
  const [isPending, startTransition] = useTransition();
  const roleLabel = role ? (roleLabels[role] ?? role) : "Sin rol";
  const isAdmin = role === "admin";

  return (
    <Menu as="div" className="relative">
      <MenuButton
        disabled={isPending}
        className="flex items-center gap-2 rounded-md p-1.5 hover:bg-black/10 disabled:opacity-50 dark:hover:bg-white/10"
      >
        <span className="sr-only">Abrir menú de usuario</span>
        <span className="flex size-8 items-center justify-center rounded-full bg-[#005595] text-sm font-semibold text-white">
          {getInitials(name)}
        </span>
        <span className="hidden text-sm font-medium sm:block">
          {isPending ? "Cerrando sesión…" : name}
        </span>
        <ChevronDownIcon className="hidden size-4 sm:block" aria-hidden="true" />
      </MenuButton>

      <MenuItems
        transition
        className="absolute right-0 z-50 mt-2 w-56 origin-top-right rounded-md border border-nav-border bg-background py-1 shadow-lg outline-none transition data-closed:scale-95 data-closed:opacity-0 data-enter:duration-100 data-enter:ease-out data-leave:duration-75 data-leave:ease-in"
      >
        {/* Quién eres (no es un botón, solo información) */}
        <div className="border-b border-nav-border px-4 py-3">
          <p className="truncate text-sm font-medium">{name}</p>
          <p className="text-xs opacity-70">{roleLabel}</p>
        </div>

        {/* Opciones de la cuenta */}
        <div className="py-1">
          <MenuItem>
            <Link href="/dashboard/change-password" className={itemClass}>
              <KeyIcon className="size-5" aria-hidden="true" />
              Cambiar contraseña
            </Link>
          </MenuItem>

          {isAdmin && (
            <MenuItem>
              <Link href="/dashboard/roles" className={itemClass}>
                <ShieldCheckIcon className="size-5" aria-hidden="true" />
                Administrar roles
              </Link>
            </MenuItem>
          )}
        </div>

        {/* Salida, separada del resto */}
        <div className="border-t border-nav-border py-1">
          <MenuItem>
            <button
              type="button"
              onClick={() => startTransition(() => logout())}
              className="flex w-full items-center gap-2 px-4 py-2 text-sm text-red-600 data-focus:bg-black/10 dark:text-red-400 dark:data-focus:bg-white/10"
            >
              <ArrowRightStartOnRectangleIcon className="size-5" aria-hidden="true" />
              Cerrar sesión
            </button>
          </MenuItem>
        </div>
      </MenuItems>
    </Menu>
  );
}