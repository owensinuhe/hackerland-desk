"use client";

import { useTransition } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

type Props = {
  param: string; // nombre en la URL: "status", "type"…
  label: string; // "Estado"
  options: { value: string; label: string }[];
};

const selectClass =
  "rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 outline-none focus:border-[#11B6F0] focus:ring-2 focus:ring-[#11B6F0]/30";

// Filtro desplegable para las listas (?status=installed, ?type=wan…).
// Igual que SearchBox: usa useSearchParams → va dentro de <Suspense>.
export default function FilterSelect({ param, label, options }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();

  function handleChange(value: string) {
    const params = new URLSearchParams(searchParams); // conserva búsqueda y otros filtros
    if (value) params.set(param, value);
    else params.delete(param);
    params.delete("page"); // filtro nuevo → primera página

    const query = params.toString();
    startTransition(() => {
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    });
  }

  return (
    <select
      aria-label={label}
      defaultValue={searchParams.get(param) ?? ""}
      onChange={(e) => handleChange(e.target.value)}
      className={`${selectClass} ${pending ? "opacity-60" : ""}`}
    >
      <option value="">{label}: todos</option>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}