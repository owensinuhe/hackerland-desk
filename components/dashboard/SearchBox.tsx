"use client";

import { useEffect, useRef, useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { MagnifyingGlassIcon } from "@heroicons/react/24/outline";
import { inputClass } from "@/components/dashboard/FormControls";

type Props = {
  placeholder: string; // "Buscar por nombre, DNI o teléfono"
};

// Caja de búsqueda reutilizable para las listas del panel.
// Guarda lo escrito en la URL (?q=…): la página del servidor lee "q" y filtra.
// Usa useSearchParams → la página debe envolverla en <Suspense fallback={<SearchBoxFallback …/>}>.
export default function SearchBox({ placeholder }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Si se sale de la página a media espera, se cancela
  useEffect(() => () => clearTimeout(timer.current), []);

  function handleChange(value: string) {
    // Espera 300 ms después de la última tecla para no consultar la base en cada letra
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const params = new URLSearchParams(searchParams); // conserva otros filtros (estado, etc.)
      const term = value.trim();
      if (term) params.set("q", term);
      else params.delete("q");
      params.delete("page"); // búsqueda nueva → primera página

      const query = params.toString();
      startTransition(() => {
        // replace: cada letra no crea una entrada nueva en el historial de "Atrás"
        router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
      });
    }, 300);
  }

  return (
    <div className="relative w-full max-w-md">
      <MagnifyingGlassIcon
        className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-neutral-400"
        aria-hidden="true"
      />
      <input
        type="search"
        aria-label={placeholder}
        placeholder={placeholder}
        defaultValue={searchParams.get("q") ?? ""}
        onChange={(e) => handleChange(e.target.value)}
        className={`${inputClass} pl-10 pr-24`}
      />
      {pending && (
        <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-neutral-500">
          Buscando…
        </span>
      )}
    </div>
  );
}

// Lo que se ve mientras carga (mismo tamaño, deshabilitado)
export function SearchBoxFallback({ placeholder }: Props) {
  return (
    <div className="relative w-full max-w-md">
      <MagnifyingGlassIcon
        className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-neutral-400"
        aria-hidden="true"
      />
      <input type="search" disabled placeholder={placeholder} className={`${inputClass} pl-10`} />
    </div>
  );
}