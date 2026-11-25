import Link from "next/link";

type Props = {
  page: number;
  totalPages: number;
  total: number;
  pageSize: number;
  basePath: string; // "/dashboard/customers"
  params: Record<string, string>; // búsqueda y filtros actuales (se conservan al cambiar de página)
};

// "Mostrando 1–25 de 340" + Anterior / Siguiente
export default function Pagination({ page, totalPages, total, pageSize, basePath, params }: Props) {
  const href = (target: number) => {
    const query = new URLSearchParams(params);
    if (target > 1) query.set("page", String(target));
    const text = query.toString();
    return text ? `${basePath}?${text}` : basePath;
  };

  const from = (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  const linkClass =
    "rounded-md border border-black/10 px-3 py-1.5 hover:bg-black/10 dark:border-white/10 dark:hover:bg-white/10";

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-4 text-sm">
      <p className="opacity-70">
        Mostrando {from}–{to} de {total}
      </p>
      {totalPages > 1 && (
        <div className="flex items-center gap-2">
          {page > 1 && (
            <Link href={href(page - 1)} className={linkClass}>
              ← Anterior
            </Link>
          )}
          <span className="opacity-70">
            Página {page} de {totalPages}
          </span>
          {page < totalPages && (
            <Link href={href(page + 1)} className={linkClass}>
              Siguiente →
            </Link>
          )}
        </div>
      )}
    </div>
  );
}