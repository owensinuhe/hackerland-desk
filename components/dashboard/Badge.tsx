// Etiqueta de estado con color (Activo, Suspendido, En bodega…)
const tones = {
  green: "bg-green-500/15 text-green-700 dark:text-green-400",
  amber: "bg-amber-500/15 text-amber-700 dark:text-amber-400",
  red: "bg-red-500/15 text-red-700 dark:text-red-400",
  blue: "bg-[#11B6F0]/15 text-[#005595] dark:text-[#11B6F0]",
  gray: "bg-black/10 opacity-70 dark:bg-white/10",
};

export type BadgeTone = keyof typeof tones;

export default function Badge({ tone, children }: { tone: BadgeTone; children: React.ReactNode }) {
  return (
    <span className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${tones[tone]}`}>
      {children}
    </span>
  );
}