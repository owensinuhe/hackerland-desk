"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  HomeIcon,
  UsersIcon,
  DocumentTextIcon,
  TicketIcon,
  SignalIcon,
  CpuChipIcon,
  RectangleStackIcon,
  ChartBarIcon,
  BanknotesIcon,
  ShieldCheckIcon,
} from "@heroicons/react/24/outline";

// Módulos del panel (todos cuelgan de /dashboard → los protege proxy.ts)
const navigation = [
  { name: "Inicio", href: "/dashboard", icon: HomeIcon },
  { name: "Clientes", href: "/dashboard/customers", icon: UsersIcon },
  { name: "Contratos", href: "/dashboard/contracts", icon: DocumentTextIcon },
  { name: "Tickets", href: "/dashboard/tickets", icon: TicketIcon },
  { name: "Red / Nodos", href: "/dashboard/network", icon: SignalIcon },
  { name: "Equipos", href: "/dashboard/equipment", icon: CpuChipIcon },
  { name: "Planes", href: "/dashboard/plans", icon: RectangleStackIcon },
  { name: "Reportería", href: "/dashboard/reports", icon: ChartBarIcon },
  { name: "Pagos", href: "/dashboard/payments", icon: BanknotesIcon },
  { name: "Usuarios", href: "/dashboard/users", icon: ShieldCheckIcon },
];

type Props = { onLinkClick?: () => void };

// Mientras no se conoce la URL, muestra el menú sin resaltar (mismo tamaño, sin saltos)
export default function DashboardNavigation({ onLinkClick }: Props) {
  return (
    <Suspense fallback={<NavList onLinkClick={onLinkClick} />}>
      <ActiveNavList onLinkClick={onLinkClick} />
    </Suspense>
  );
}

function ActiveNavList({ onLinkClick }: Props) {
  const pathname = usePathname();
  return <NavList pathname={pathname} onLinkClick={onLinkClick} />;
}

function NavList({ pathname, onLinkClick }: Props & { pathname?: string }) {
  return (
    <nav aria-label="Módulos">
      <ul className="flex flex-col gap-1">
        {navigation.map((item) => {
          // "Inicio" solo se marca en /dashboard exacto; los demás también en sus subrutas
          const active =
            item.href === "/dashboard"
              ? pathname === item.href
              : pathname === item.href || !!pathname?.startsWith(`${item.href}/`);

          return (
            <li key={item.href}>
              <Link
                href={item.href}
                onClick={onLinkClick}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#005595] text-white"
                    : "hover:bg-black/10 dark:hover:bg-white/10"
                }`}
              >
                <item.icon className="size-5 shrink-0" aria-hidden="true" />
                {item.name}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
