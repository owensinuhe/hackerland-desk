import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";

// No muestra nada: si hay sesión, manda al tablero.
// Usar SIEMPRE dentro de <Suspense> (lee la sesión → cacheComponents).
export default async function RedirectIfSignedIn() {
  if (await getSession()) redirect("/dashboard");
  return null;
}