// Estilos y piezas compartidas por todos los formularios del panel.
// No lleva "use client": no tiene estado, sirve en servidor y en cliente.

// Campo de texto, número, select y textarea
export const inputClass =
  "w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm text-neutral-900 outline-none focus:border-[#11B6F0] focus:ring-2 focus:ring-[#11B6F0]/30 disabled:opacity-60 aria-[invalid=true]:border-red-500";

// Etiqueta encima del campo
export const labelClass = "mb-1 block text-sm font-medium";

// Botón principal (Guardar)
export const submitClass =
  "rounded-md bg-[#005595] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#004477] disabled:opacity-60";

// Botón o enlace secundario (Cancelar)
export const cancelClass =
  "rounded-md px-4 py-2 text-sm font-medium hover:bg-black/10 dark:hover:bg-white/10";

// Mensaje de error debajo de un campo (muestra solo el primero)
export function FieldError({ messages }: { messages?: string[] }) {
  if (!messages?.length) return null;
  return <p className="mt-1 text-sm text-red-500">{messages[0]}</p>;
}