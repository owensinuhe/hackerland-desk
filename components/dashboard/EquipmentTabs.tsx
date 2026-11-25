import Link from "next/link";

const tabs = [
  { key: "devices", label: "Aparatos", href: "/dashboard/equipment" },
  { key: "models", label: "Modelos", href: "/dashboard/equipment/models" },
] as const;

// Pestañas del módulo Equipos
export default function EquipmentTabs({ current }: { current: (typeof tabs)[number]["key"] }) {
  return (
    <nav
      aria-label="Secciones de Equipos"
      className="mt-4 flex gap-1 border-b border-black/10 dark:border-white/10"
    >
      {tabs.map((tab) => {
        const active = tab.key === current;
        return (
          <Link
            key={tab.key}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium ${
              active ? "border-[#11B6F0]" : "border-transparent opacity-70 hover:opacity-100"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}