import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as authSchema from "./schema/auth";
import * as locationsSchema from "./schema/locations";
import * as networkSchema from "./schema/network";
import * as plansSchema from "./schema/plans";
import * as customersSchema from "./schema/customers";
import * as contractsSchema from "./schema/contracts";
import * as ticketsSchema from "./schema/tickets";
import * as devicesSchema from "./schema/devices";

// Todas las tablas juntas, para que Drizzle y Better Auth las conozcan.
export const schema = {
  ...authSchema,
  ...locationsSchema,
  ...customersSchema,
  ...networkSchema,
  ...plansSchema,
  ...contractsSchema,
  ...ticketsSchema,
  ...devicesSchema,
};

// En desarrollo Next recarga los archivos al guardar; guardamos el pool
// en globalThis para no abrir una conexión nueva en cada recarga.
const globalForDb = globalThis as unknown as { pool?: Pool };

const pool =
  globalForDb.pool ?? new Pool({ connectionString: process.env.DATABASE_URL });

if (process.env.NODE_ENV !== "production") globalForDb.pool = pool;

export const db = drizzle(pool, { schema });
