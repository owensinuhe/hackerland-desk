import { Suspense } from "react";
import NavigationGuest from "@/components/NavigationGuest";
import RedirectIfSignedIn from "@/components/RedirectIfSignedIn";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Suspense fallback={null}>
        <RedirectIfSignedIn />
      </Suspense>
      <NavigationGuest showLogin={false} />
      <main className="flex flex-1 flex-col">{children}</main>
    </>
  );
}