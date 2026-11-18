"use client";

import Link from "next/link";
import { CloseButton, Popover, PopoverButton, PopoverPanel } from "@headlessui/react";
import { BellIcon } from "@heroicons/react/24/outline";

// Forma de una notificación (más adelante vendrán de la base)
export type AppNotification = {
  id: string;
  title: string;
  description?: string;
  time: string;   // texto ya formateado en el servidor, ej. "hace 5 min"
  href?: string;  // a dónde lleva al tocarla, ej. /dashboard/tickets/123
  read?: boolean;
};

type Props = {
  notifications?: AppNotification[];
};

export default function NotificationPanel({ notifications = [] }: Props) {
  const unread = notifications.filter((n) => !n.read).length;

  return (
    <Popover className="relative">
      <PopoverButton className="relative flex h-9 w-9 items-center justify-center rounded-md outline-none hover:bg-black/10 focus-visible:ring-2 focus-visible:ring-[#11B6F0] dark:hover:bg-white/10">
        <span className="sr-only">
          {unread > 0 ? `Notificaciones (${unread} sin leer)` : "Notificaciones"}
        </span>
        <BellIcon className="size-6" aria-hidden="true" />
        {/* Puntito cuando hay algo sin leer */}
        {unread > 0 && (
          <span className="absolute top-1.5 right-1.5 size-2 rounded-full bg-[#11B6F0]" aria-hidden="true" />
        )}
      </PopoverButton>

      <PopoverPanel
        transition
        anchor={{ to: "bottom end", gap: 8, padding: 8 }}
        className="z-50 w-80 max-w-[calc(100vw-1rem)] rounded-md border border-nav-border bg-background shadow-lg transition data-closed:translate-y-1 data-closed:opacity-0 data-enter:duration-150 data-enter:ease-out data-leave:duration-100 data-leave:ease-in"
      >
        <div className="border-b border-nav-border px-4 py-3">
          <h2 className="text-sm font-semibold">Notificaciones</h2>
        </div>

        {notifications.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
            <BellIcon className="size-8 opacity-40" aria-hidden="true" />
            <p className="text-sm opacity-70">No tienes notificaciones</p>
          </div>
        ) : (
          <ul className="max-h-96 divide-y divide-nav-border/40 overflow-y-auto">
            {notifications.map((n) => (
              <li key={n.id}>
                <NotificationItem notification={n} />
              </li>
            ))}
          </ul>
        )}
      </PopoverPanel>
    </Popover>
  );
}

function NotificationItem({ notification: n }: { notification: AppNotification }) {
  const content = (
    <>
      <p className={`text-sm ${n.read ? "" : "font-semibold"}`}>{n.title}</p>
      {n.description && <p className="mt-0.5 text-xs opacity-70">{n.description}</p>}
      <p className="mt-1 text-xs opacity-50">{n.time}</p>
    </>
  );

  // Si lleva a algún lado: es un enlace que además cierra el panel
  return n.href ? (
    <CloseButton
      as={Link}
      href={n.href}
      className="block px-4 py-3 hover:bg-black/5 dark:hover:bg-white/5"
    >
      {content}
    </CloseButton>
  ) : (
    <div className="px-4 py-3">{content}</div>
  );
}