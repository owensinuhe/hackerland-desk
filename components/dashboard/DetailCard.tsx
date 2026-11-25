// Recuadro con título (y botón opcional a la derecha) para las fichas de detalle
export default function DetailCard({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-black/10 p-5 dark:border-white/10">
      <div className="mb-4 flex items-center justify-between gap-4">
        <h2 className="font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </div>
  );
}

// Fila "etiqueta: valor" dentro de <dl className="grid grid-cols-[auto_1fr] …">; sin valor → "—"
export function DetailItem({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <>
      <dt className="opacity-70">{label}</dt>
      <dd>{value || "—"}</dd>
    </>
  );
}