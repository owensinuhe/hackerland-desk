"use server";

import { count, eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { redirect, RedirectType } from "next/navigation";
import {
  type CountryCode,
  isSupportedCountry,
  parsePhoneNumberFromString,
  validatePhoneNumberLength,
} from "libphonenumber-js";
import { z } from "zod";
import { db } from "@/db";
import { contracts } from "@/db/schema/contracts";
import { addresses, customers, customerType, idType } from "@/db/schema/customers";
import { coordinatesField } from "@/lib/coordinates";
import { type FormState, isUniqueViolation, optionalText, readFields } from "@/lib/form-utils";
import { requireSession } from "@/lib/session";

// ---------- Reglas ----------

// Nombres de personas: letras (con tildes y ñ), espacios, guion y apóstrofo. "María José", "O'Brien"
const PERSON_NAME = /^\p{L}+(?:[ '’-]+\p{L}+)*$/u;

// Identificación, ya sin espacios ni guiones
const ID_RULES = {
  dni: { pattern: /^\d{13}$/, message: "El DNI tiene 13 dígitos, sin guiones." },
  passport: { pattern: /^[A-Z0-9]{1,9}$/, message: "El pasaporte lleva hasta 9 letras o números." },
  rtn: { pattern: /^\d{14,15}$/, message: "El RTN tiene de 14 a 15 dígitos, sin guiones." },
} as const;

// ¿La cantidad de dígitos sirve para ese país? (libphonenumber-js)
function phoneError(number: string, country: string) {
  if (!isSupportedCountry(country)) return "Elige el país.";
  if (!number) return "Escribe el número.";
  switch (validatePhoneNumberLength(number, country)) {
    case undefined:
      return null;
    case "TOO_SHORT":
      return "Le faltan dígitos para ese país.";
    case "TOO_LONG":
      return "Tiene más dígitos de los que usa ese país.";
    default:
      return "La cantidad de dígitos no es válida para ese país.";
  }
}

// 99998888 + HN → "+50499998888"
const toInternational = (number: string, country: string) =>
  parsePhoneNumberFromString(number, country as CountryCode)!.number;

const cleanSpaces = (value: string) => value.normalize("NFC").trim().replace(/\s+/g, " ");
const onlyDigits = (value: string) => value.replace(/\D/g, "");

// ---------- Esquemas ----------

const CustomerSchema = z
  .object({
    customerType: z.enum(customerType.enumValues, { error: "Elige el tipo de cliente." }),
    firstName: z.string().transform(cleanSpaces).pipe(z.string().max(100, "Máximo 100 caracteres.")),
    lastName: z.string().transform(cleanSpaces).pipe(z.string().max(100, "Máximo 100 caracteres.")),
    idType: z.enum(idType.enumValues, { error: "Elige el tipo de identificación." }),
    idNumber: z.string().transform((value) => value.replace(/[\s-]/g, "").toUpperCase()),
    phoneCountry: z.string(),
    phone: z.string().transform(onlyDigits),
    phone2Country: z.string(),
    phone2: z.string().transform(onlyDigits),
    email: z
      .string()
      .trim()
      .refine((value) => value === "" || z.email().safeParse(value).success, "Correo no válido.")
      .transform((value) => value || null),
  })
  .superRefine((c, ctx) => {
    const issue = (path: string, message: string) => ctx.addIssue({ code: "custom", path: [path], message });

    if (c.customerType === "individual") {
      if (!c.firstName) issue("firstName", "Escribe los nombres.");
      else if (!PERSON_NAME.test(c.firstName)) issue("firstName", "Solo letras, espacios, guion y apóstrofo.");
      if (!c.lastName) issue("lastName", "Escribe los apellidos.");
      else if (!PERSON_NAME.test(c.lastName)) issue("lastName", "Solo letras, espacios, guion y apóstrofo.");
    } else {
      if (!c.firstName) issue("firstName", "Escribe el nombre de la empresa.");
      if (c.idType !== "rtn") issue("idType", "Una empresa se identifica con su RTN.");
    }

    if (!c.idNumber) issue("idNumber", "Escribe el número de identificación.");
    else if (!ID_RULES[c.idType].pattern.test(c.idNumber)) issue("idNumber", ID_RULES[c.idType].message);

    const phone = phoneError(c.phone, c.phoneCountry);
    if (phone) issue("phone", phone);
    const phone2 = c.phone2 ? phoneError(c.phone2, c.phone2Country) : null;
    if (phone2) issue("phone2", phone2);
  })
  // Lo que se guarda: teléfonos en formato internacional; una empresa no lleva apellidos
  .transform((c) => ({
    customerType: c.customerType,
    firstName: c.firstName,
    lastName: c.customerType === "company" ? null : c.lastName,
    idType: c.idType,
    idNumber: c.idNumber,
    phone: toInternational(c.phone, c.phoneCountry),
    phone2: c.phone2 ? toInternational(c.phone2, c.phone2Country) : null,
    email: c.email,
  }));

const AddressSchema = z.object({
  municipalityCode: z.string().regex(/^\d{4}$/, "Elige un municipio."),
  sector: optionalText(100),
  neighborhood: z.string().trim().min(1, "Escribe la colonia, barrio o aldea.").max(150, "Máximo 150 caracteres."),
  reference: optionalText(500),
  coordinates: coordinatesField, // → { latitude, longitude }
});

// ---------- Campos y tipos ----------

const CUSTOMER_FIELDS = [
  "customerType", "firstName", "lastName", "idType", "idNumber",
  "phoneCountry", "phone", "phone2Country", "phone2", "email",
] as const;
// departmentCode solo filtra municipios: no se guarda, pero se devuelve si hay error
const ADDRESS_FIELDS = [
  "departmentCode", "municipalityCode", "sector", "neighborhood", "reference", "coordinates",
] as const;
const NEW_CUSTOMER_FIELDS = [...CUSTOMER_FIELDS, ...ADDRESS_FIELDS] as const;

type CustomerField = (typeof CUSTOMER_FIELDS)[number];
type AddressField = (typeof ADDRESS_FIELDS)[number];

export type CustomerFormState = FormState<CustomerField | AddressField>;
export type AddressFormState = FormState<AddressField>;

const ID_TAKEN = { idNumber: ["Ya existe un cliente con esa identificación."] };

// Errores de un safeParse, por campo
function fieldErrorsOf(result: { success: boolean; error?: z.ZodError }) {
  return result.success || !result.error ? {} : z.flattenError(result.error).fieldErrors;
}

// ---------- Cliente ----------

export async function createCustomer(
  _prev: CustomerFormState,
  formData: FormData,
): Promise<CustomerFormState> {
  await requireSession();

  // Cliente nuevo = datos del cliente + su primera dirección (se revisan los dos a la vez)
  const values = readFields(formData, NEW_CUSTOMER_FIELDS);
  const customer = CustomerSchema.safeParse(values);
  const address = AddressSchema.safeParse(values);
  if (!customer.success || !address.success) {
    return {
      error: "Revisa los campos marcados.",
      fieldErrors: { ...fieldErrorsOf(customer), ...fieldErrorsOf(address) },
      values,
    };
  }

  const { coordinates, ...addressData } = address.data;

  let customerId: number;
  try {
    // Cliente y dirección se guardan juntos: si falla uno, no se guarda ninguno
    customerId = await db.transaction(async (tx) => {
      const [created] = await tx.insert(customers).values(customer.data).returning({ id: customers.id });
      await tx.insert(addresses).values({ customerId: created.id, ...addressData, ...coordinates });
      return created.id;
    });
  } catch (err) {
    if (isUniqueViolation(err, "customers_id_type_id_number_unique")) return { fieldErrors: ID_TAKEN, values };
    throw err;
  }

  // A la ficha: desde ahí se agregan direcciones y contratos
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
    if (isUniqueViolation(err, "customers_id_type_id_number_unique")) return { fieldErrors: ID_TAKEN, values };
    throw err;
  }

  if (updated.length === 0) return { error: "Este cliente ya no existe.", values };

  redirect(`/dashboard/customers/${id}`, RedirectType.replace);
}

// Solo si nunca tuvo contratos (la base lo bloquea con "restrict").
// Sus direcciones se borran solas ("cascade").
export async function deleteCustomer(id: number): Promise<{ error?: string }> {
  await requireSession();

  const contract = await db.query.contracts.findFirst({
    where: eq(contracts.customerId, id),
    columns: { id: true },
  });
  if (contract) {
    return {
      error: "No se puede eliminar: el cliente tiene contratos registrados (aunque estén cancelados).",
    };
  }

  await db.delete(customers).where(eq(customers.id, id));
  redirect("/dashboard/customers", RedirectType.replace);
}

// ---------- Direcciones (modales en la ficha del cliente) ----------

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

  refresh(); // vuelve a cargar la ficha con la dirección nueva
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

// Solo si ningún contrato la usa (ni cancelado) y no es la única del cliente
export async function deleteAddress(addressId: number): Promise<{ error?: string }> {
  await requireSession();

  const address = await db.query.addresses.findFirst({
    where: eq(addresses.id, addressId),
    columns: { customerId: true },
  });
  if (!address) return {};

  const [contract, [{ total }]] = await Promise.all([
    db.query.contracts.findFirst({ where: eq(contracts.addressId, addressId), columns: { id: true } }),
    db.select({ total: count() }).from(addresses).where(eq(addresses.customerId, address.customerId)),
  ]);
  if (contract) return { error: "No se puede eliminar: un contrato usa esta dirección (aunque esté cancelado)." };
  if (total <= 1) return { error: "No se puede eliminar: es la única dirección del cliente." };

  await db.delete(addresses).where(eq(addresses.id, addressId));
  refresh();
  return {};
}
