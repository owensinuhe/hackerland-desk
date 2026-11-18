"use server";

import { headers } from "next/headers";
import { redirect, RedirectType } from "next/navigation";
import { auth } from "@/lib/auth";

export async function logout() {
  // Borra la sesión en la base y la cookie del navegador (de eso se encarga nextCookies())
  await auth.api.signOut({ headers: await headers() });

  // De vuelta a la portada pública; "replace" evita que "Atrás" regrese al panel
  redirect("/", RedirectType.replace);
}