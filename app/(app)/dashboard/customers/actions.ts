"use server";

import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { redirect, RedirectType } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { addresses, customers } from "@/db/schema/customers";
import { services } from "@/db/schema/services";
import { coordinatesField } from "@/lib/coordinates";
import { type FormState, isUniqueViolation, optionalText, readFields } from "@/lib/form-utils";
import { requireSession } from "@/lib/session";

// ---------- Esquemas ----------

const CustomerSchema = z.object({
  firstName: z.string().trim().min(1, "Escribe el nombre.").max(100, "Máximo 100 caracteres."),
  lastName: z.string().trim().min(1, "Escribe el apellido.").max(100, "Máximo 100 caracteres."),
  dni: optionalText(20),
  phone: z.string().trim().min(1, "Escribe un teléfono.").max(20, "Máximo 20 caracteres."),
  phone2: optionalText(20),
  email: z
    .string()
    .trim()
    .refine((value) => value === "" || z.email().safeParse(value).success, "Correo no válido.")
    .transform((value) => value || null),
});

const AddressSchema = z.object({
  municipalityCode: z.string().regex(/^\d{4}$/, "Elige un municipio."),
  sector: optionalText(100),
  neighborhood: z.string().trim().min(1, "Escribe la colonia, barrio o aldea.").max(150, "Máximo 150 caracteres."),
  reference: optionalText(500),
  coordinates: coordinatesField, // → { latitude, longitude }
});

// Cliente nuevo = datos del cliente + su primera dirección
const NewCustomerSchema = z.object({ ...CustomerSchema.shape, ...AddressSchema.shape });

// ---------- Campos y tipos ----------

const CUSTOMER_FIELDS = ["firstName", "lastName", "dni", "phone", "phone2", "email"] as const;
// departmentCode solo filtra municipios: no se guarda, pero se devuelve si hay error
const ADDRESS_FIELDS = [
  "departmentCode", "municipalityCode", "sector", "neighborhood", "reference", "coordinates",
] as const;
const NEW_CUSTOMER_FIELDS = [...CUSTOMER_FIELDS, ...ADDRESS_FIELDS] as const;

type CustomerField = (typeof CUSTOMER_FIELDS)[number];
type AddressField = (typeof ADDRESS_FIELDS)[number];

export type CustomerFormState = FormState<CustomerField | AddressField>;
export type AddressFormState = FormState<AddressField>;

const DNI_TAKEN = { dni: ["Ya existe un cliente con ese DNI."] };

// ---------- Cliente ----------

export async function createCustomer(
  _prev: CustomerFormState,
  formData: FormData,
): Promise<CustomerFormState> {
  await requireSession();

  const values = readFields(formData, NEW_CUSTOMER_FIELDS);
  const parsed = NewCustomerSchema.safeParse(values);
  if (!parsed.success) {
    return {
      error: "Revisa los campos marcados.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
      values,
    };
  }

  const { municipalityCode, sector, neighborhood, reference, coordinates, ...customer } = parsed.data;

  let customerId: number;
  try {
    // Cliente y dirección se guardan juntos: si falla uno, no se guarda ninguno
    customerId = await db.transaction(async (tx) => {
      const [created] = await tx.insert(customers).values(customer).returning({ id: customers.id });

      await tx.insert(addresses).values({
        customerId: created.id,
        municipalityCode,
        sector,
        neighborhood,
        reference,
        ...coordinates,
      });
      return created.id;
    });
  } catch (err) {
    if (isUniqueViolation(err, "customers_dni_unique")) return { fieldErrors: DNI_TAKEN, values };
    throw err;
  }

  // Al detalle: desde ahí se agregan direcciones y servicios
  redirect(`/dashboard/customers/${customerId}`, RedirectType.replace);
}

// id llega con .bind(null, id) desde la página de editar
export async function updateCustomer(
  id: number,
  _prev: CustomerFormState,
  formData: FormData,
): Promise<CustomerFormState> {
  await requireSession();

  const values = readFields(formData, CUSTOMER_FIELDS);
  const parsed = CustomerSchema.safeParse(values);
  if (!parsed.success) {
    return {
      error: "Revisa los campos marcados.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
      values,
    };
  }

  let updated: { id: number }[];
  try {
    updated = await db
      .update(customers)
      .set(parsed.data)
      .where(eq(customers.id, id))
      .returning({ id: customers.id });
  } catch (err) {
    if (isUniqueViolation(err, "customers_dni_unique")) return { fieldErrors: DNI_TAKEN, values };
    throw err;
  }

  if (updated.length === 0) return { error: "Este cliente ya no existe.", values };

  redirect(`/dashboard/customers/${id}`, RedirectType.replace);
}

// Solo si nunca tuvo servicios (la base lo bloquea con "restrict").
// Sus direcciones se borran solas ("cascade").
export async function deleteCustomer(id: number): Promise<{ error?: string }> {
  await requireSession();

  const service = await db.query.services.findFirst({
    where: eq(services.customerId, id),
    columns: { id: true },
  });
  if (service) {
    return {
      error: "No se puede eliminar: el cliente tiene servicios registrados (aunque estén cancelados).",
    };
  }

  await db.delete(customers).where(eq(customers.id, id));
  redirect("/dashboard/customers", RedirectType.replace);
}

// ---------- Direcciones (modal en el detalle del cliente) ----------

export async function createAddress(
  customerId: number,
  _prev: AddressFormState,
  formData: FormData,
): Promise<AddressFormState> {
  await requireSession();

  const values = readFields(formData, ADDRESS_FIELDS);
  const parsed = AddressSchema.safeParse(values);
  if (!parsed.success) {
    return {
      error: "Revisa los campos marcados.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
      values,
    };
  }

  const customer = await db.query.customers.findFirst({
    where: eq(customers.id, customerId),
    columns: { id: true },
  });
  if (!customer) return { error: "Este cliente ya no existe.", values };

  const { coordinates, ...address } = parsed.data;
  await db.insert(addresses).values({ customerId, ...address, ...coordinates });

  refresh(); // vuelve a cargar el detalle con la dirección nueva
  return { ok: true }; // el modal se cierra
}

export async function updateAddress(
  addressId: number,
  _prev: AddressFormState,
  formData: FormData,
): Promise<AddressFormState> {
  await requireSession();

  const values = readFields(formData, ADDRESS_FIELDS);
  const parsed = AddressSchema.safeParse(values);
  if (!parsed.success) {
    return {
      error: "Revisa los campos marcados.",
      fieldErrors: z.flattenError(parsed.error).fieldErrors,
      values,
    };
  }

  const { coordinates, ...address } = parsed.data;
  const updated = await db
    .update(addresses)
    .set({ ...address, ...coordinates })
    .where(eq(addresses.id, addressId))
    .returning({ id: addresses.id });
  if (updated.length === 0) return { error: "Esta dirección ya no existe.", values };

  refresh();
  return { ok: true };
}