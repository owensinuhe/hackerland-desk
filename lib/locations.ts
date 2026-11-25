import { db } from "@/db";
import { departments, municipalities } from "@/db/schema/locations";

export type Department = { code: string; name: string };
export type Municipality = { code: string; departmentCode: string; name: string };
export type Locations = { departments: Department[]; municipalities: Municipality[] };

// Orden alfabético en español (respeta tildes)
const byName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, "es");

// Catálogos para las listas desplegables (solo en el servidor, dentro de <Suspense>)
export async function getLocations(): Promise<Locations> {
  const [departmentList, municipalityList] = await Promise.all([
    db.select({ code: departments.code, name: departments.name }).from(departments),
    db
      .select({
        code: municipalities.code,
        departmentCode: municipalities.departmentCode,
        name: municipalities.name,
      })
      .from(municipalities),
  ]);

  return {
    departments: departmentList.sort(byName),
    municipalities: municipalityList.sort(byName),
  };
}