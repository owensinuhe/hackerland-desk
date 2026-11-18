import { Suspense } from "react";
import { requireSession } from "@/lib/session";
import DashboardPanel from "@/components/dashboard/DashboardPanel";
import UserMenu from "@/components/dashboard/UserMenu";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <DashboardPanel
      userMenu={
        <Suspense fallback={<UserMenuSkeleton />}>
          <CurrentUserMenu />
        </Suspense>
      }
    >
      <Suspense fallback={<p className="p-8 text-sm opacity-70">Cargando…</p>}>
        <SessionGuard>{children}</SessionGuard>
      </Suspense>
    </DashboardPanel>
  );
}

// Sin sesión → /auth/login (verificación real, contra la base)
async function SessionGuard({ children }: { children: React.ReactNode }) {
  await requireSession();
  return <>{children}</>;
}

// Lee la sesión y arma el menú con nombre y rol
async function CurrentUserMenu() {
  const { user } = await requireSession();
  return <UserMenu name={user.name} role={user.role} />;
}

// Círculo gris del mismo tamaño que el avatar, mientras llega la sesión
function UserMenuSkeleton() {
  return <div className="m-1.5 size-8 animate-pulse rounded-full bg-black/10 dark:bg-white/10" />;
}