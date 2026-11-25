import { sql } from "drizzle-orm";
import { db } from "@/db";
import { departments, municipalities } from "@/db/schema/locations";
import data from "./data/locations.json";

// Carga o actualiza departamentos y municipios desde scripts/data/locations.json.
// Es un "upsert": si el código no existe lo crea; si ya existe le actualiza el nombre.
// Se puede correr las veces que haga falta (ej. después de corregir un nombre en el JSON).
async function main() {
  await db.transaction(async (tx) => {
    // Primero los departamentos: los municipios apuntan a ellos (FK)
    await tx
      .insert(departments)
      .values(data.departments)
      .onConflictDoUpdate({
        target: departments.code,
        set: { name: sql`excluded.name` },
      });

    await tx
      .insert(municipalities)
      .values(data.municipalities)
      .onConflictDoUpdate({
        target: municipalities.code,
        set: {
          name: sql`excluded.name`,
          departmentCode: sql`excluded.department_code`,
        },
      });
  });

  console.log(
    `✅ ${data.departments.length} departamentos y ${data.municipalities.length} municipios cargados.`,
  );
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });