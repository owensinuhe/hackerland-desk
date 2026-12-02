"use client";

import { startTransition, useActionState, useState } from "react";
import Link from "next/link";
import { ChevronDownIcon } from "@heroicons/react/24/outline";
import type { CustomerFormState } from "@/app/(app)/dashboard/customers/actions";
import type { PhoneCountry } from "@/lib/format";
import type { Locations } from "@/lib/locations";
import AddressFields from "@/components/dashboard/AddressFields";
import {
  cancelClass,
  FieldError,
  inputClass,
  labelClass,
  submitClass,
} from "@/components/dashboard/FormControls";

type Props = {
  // createCustomer, o updateCustomer.bind(null, id) al editar
  action: (state: CustomerFormState, formData: FormData) => Promise<CustomerFormState>;
  initialValues: NonNullable<CustomerFormState["values"]>;
  submitLabel: string;
  cancelHref: string;
  countries: PhoneCountry[]; // todos los países, armado en el servidor (lib/format)
  // Solo al crear: muestra la sección "Dirección" (la primera dirección del cliente).
  // Al editar no se pasa: las direcciones se manejan con los modales de la ficha.
  locations?: Locations;
};

type CustomerType = "individual" | "company";
type IdType = "dni" | "passport" | "rtn";

// Identificación: qué se puede escribir y cuántos caracteres (el servidor valida igual).
// El largo se corta después de limpiar: así, pegar "0501-1990-12345" deja los 13 dígitos.
const ID_INPUT = {
  dni: { label: "DNI", maxLength: 13, placeholder: "0501199012345", clean: (v: string) => v.replace(/\D/g, "") },
  passport: {
    label: "Pasaporte",
    maxLength: 9,
    placeholder: "A1234567",
    clean: (v: string) => v.replace(/[^0-9a-z]/gi, "").toUpperCase(),
  },
  rtn: { label: "RTN", maxLength: 15, placeholder: "05011990123456", clean: (v: string) => v.replace(/\D/g, "") },
} as const;

const radioClass = "size-4 accent-[#005595]";

export default function CustomerForm({
  action,
  initialValues,
  submitLabel,
  cancelHref,
  countries,
  locations,
}: Props) {
  const [state, formAction, pending] = useActionState(action, {});
  // Si hubo error se muestra lo que escribió el usuario; si no, los valores iniciales
  const values = state.values ?? initialValues;
  const errors = state.fieldErrors ?? {};

  // Sin reinicio automático: si el servidor devuelve un error, todos los campos
  // (también los <select>) se quedan como los dejó el usuario
  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    startTransition(() => formAction(data));
  }

  const [customerType, setCustomerType] = useState<CustomerType>(
    values.customerType === "company" ? "company" : "individual",
  );
  const [idType, setIdType] = useState<IdType>(
    values.idType === "passport" || values.idType === "rtn" ? values.idType : "dni",
  );
  const [idNumber, setIdNumber] = useState(values.idNumber ?? "");

  const isCompany = customerType === "company";
  // Una empresa solo se identifica con RTN
  const currentIdType: IdType = isCompany ? "rtn" : idType;
  const idInput = ID_INPUT[currentIdType];

  function changeCustomerType(type: CustomerType) {
    setCustomerType(type);
    if (type === "company") setIdNumber((v) => ID_INPUT.rtn.clean(v).slice(0, ID_INPUT.rtn.maxLength));
  }

  function changeIdType(type: IdType) {
    setIdType(type);
    setIdNumber((v) => ID_INPUT[type].clean(v).slice(0, ID_INPUT[type].maxLength));
  }

  return (
    <form onSubmit={handleSubmit} className="mt-6 flex max-w-3xl flex-col gap-8">
      {/* Datos del cliente */}
      <fieldset className="grid gap-4 sm:grid-cols-2">
        <legend className="mb-4 text-lg font-semibold">Datos del cliente</legend>

        <div className="sm:col-span-2">
          <span className={labelClass}>Tipo de cliente *</span>
          <div className="flex flex-wrap gap-6">
            {(["individual", "company"] as const).map((type) => (
              <label key={type} className="flex items-center gap-2 text-sm">
                <input type="radio" name="customerType" value={type}
                  checked={customerType === type} onChange={() => changeCustomerType(type)}
                  className={radioClass} />
                {type === "individual" ? "Individuo" : "Empresa"}
              </label>
            ))}
          </div>
          <FieldError messages={errors.customerType} />
        </div>

        {/* Mismo campo para nombres o empresa: al cambiar de tipo no se pierde lo escrito */}
        <div className={isCompany ? "sm:col-span-2" : undefined}>
          <label htmlFor="firstName" className={labelClass}>
            {isCompany ? "Nombre de la empresa *" : "Nombres *"}
          </label>
          <input id="firstName" name="firstName" required maxLength={100}
            defaultValue={values.firstName} aria-invalid={!!errors.firstName}
            className={inputClass} />
          <FieldError messages={errors.firstName} />
        </div>

        {!isCompany && (
          <div>
            <label htmlFor="lastName" className={labelClass}>Apellidos *</label>
            <input id="lastName" name="lastName" required maxLength={100}
              defaultValue={values.lastName} aria-invalid={!!errors.lastName}
              className={inputClass} />
            <FieldError messages={errors.lastName} />
          </div>
        )}

        <div>
          <span className={labelClass}>Identificación *</span>
          <div className="flex flex-wrap gap-x-6 gap-y-2 py-2">
            {(["dni", "passport", "rtn"] as const).map((type) => (
              <label key={type} className={`flex items-center gap-2 text-sm ${isCompany && type !== "rtn" ? "opacity-50" : ""}`}>
                <input type="radio" name="idType" value={type}
                  checked={currentIdType === type} onChange={() => changeIdType(type)}
                  disabled={isCompany && type !== "rtn"}
                  className={radioClass} />
                {ID_INPUT[type].label}
              </label>
            ))}
          </div>
          <FieldError messages={errors.idType} />
        </div>

        <div>
          <label htmlFor="idNumber" className={labelClass}>Número de {idInput.label} *</label>
          <input id="idNumber" name="idNumber" required
            placeholder={idInput.placeholder}
            inputMode={currentIdType === "passport" ? "text" : "numeric"}
            value={idNumber}
            onChange={(e) => setIdNumber(idInput.clean(e.target.value).slice(0, idInput.maxLength))}
            aria-invalid={!!errors.idNumber} aria-describedby="idNumber-help"
            className={inputClass} />
          <p id="idNumber-help" className="mt-1 text-xs opacity-70">Sin guiones.</p>
          <FieldError messages={errors.idNumber} />
        </div>

        <PhoneField
          id="phone" countryName="phoneCountry" label="Teléfono" required
          countries={countries}
          defaultCountry={values.phoneCountry} defaultNumber={values.phone}
          errors={errors.phone}
        />

        <PhoneField
          id="phone2" countryName="phone2Country" label="Teléfono 2"
          countries={countries}
          defaultCountry={values.phone2Country} defaultNumber={values.phone2}
          errors={errors.phone2}
        />

        <div className="sm:col-span-2">
          <label htmlFor="email" className={labelClass}>Correo</label>
          <input id="email" name="email" type="email" maxLength={255}
            defaultValue={values.email} aria-invalid={!!errors.email}
            className={`${inputClass} sm:max-w-sm`} />
          <FieldError messages={errors.email} />
        </div>
      </fieldset>

      {/* Primera dirección (solo al crear) */}
      {locations && (
        <fieldset className="grid gap-4 sm:grid-cols-2">
          <legend className="mb-4 text-lg font-semibold">Dirección</legend>
          <AddressFields locations={locations} values={values} errors={errors} />
        </fieldset>
      )}

      {state.error && (
        <p className="text-sm text-red-500" role="alert">{state.error}</p>
      )}

      <div className="flex items-center gap-3">
        <button type="submit" disabled={pending} className={submitClass}>
          {pending ? "Guardando…" : submitLabel}
        </button>
        <Link href={cancelHref} className={cancelClass}>
          Cancelar
        </Link>
      </div>
    </form>
  );
}

type PhoneFieldProps = {
  id: "phone" | "phone2"; // nombre del campo del número
  countryName: "phoneCountry" | "phone2Country"; // nombre del campo del país
  label: string;
  required?: boolean;
  countries: PhoneCountry[];
  defaultCountry?: string;
  defaultNumber?: string;
  errors?: string[];
};

// País (prefijo) + número solo con dígitos. No deja escribir más dígitos de los que
// acepta el país; el servidor revisa la cantidad exacta y lo guarda como +50499998888.
// El campo cerrado muestra solo el prefijo (+504); al abrirlo, la lista muestra
// "Honduras (+504)" porque varios países comparten prefijo (+1, +7, +44…).
function PhoneField({
  id,
  countryName,
  label,
  required = false,
  countries,
  defaultCountry,
  defaultNumber = "",
  errors,
}: PhoneFieldProps) {
  const [country, setCountry] = useState(defaultCountry || "HN");
  const [number, setNumber] = useState(defaultNumber);
  const selected = countries.find((c) => c.code === country);
  const maxDigits = selected?.maxDigits ?? 15;

  // Solo dígitos; si se pega con el prefijo ("+504 9999-8888"), se quita el +504
  function cleanNumber(text: string) {
    let digits = text.replace(/\D/g, "");
    if (selected && text.trim().startsWith("+") && digits.startsWith(selected.callingCode)) {
      digits = digits.slice(selected.callingCode.length);
    }
    return digits.slice(0, maxDigits);
  }

  function changeCountry(code: string) {
    setCountry(code);
    const max = countries.find((c) => c.code === code)?.maxDigits ?? 15;
    setNumber((n) => n.slice(0, max));
  }

  return (
    <div>
      <label htmlFor={id} className={labelClass}>{label}{required && " *"}</label>
      <div className="flex gap-2">
        <div className="relative w-24 shrink-0">
          {/* El select real va encima, invisible: recibe el clic y el teclado */}
          <select name={countryName} aria-label={`País de ${label.toLowerCase()}`}
            value={country} onChange={(e) => changeCountry(e.target.value)}
            className="peer absolute inset-0 z-10 w-full cursor-pointer opacity-0">
            {countries.map((c) => (
              <option key={c.code} value={c.code}>{c.label}</option>
            ))}
          </select>
          {/* Lo que se ve: solo el prefijo */}
          <div aria-hidden="true"
            className={`${inputClass} flex items-center justify-between gap-1 peer-focus:border-[#11B6F0] peer-focus:ring-2 peer-focus:ring-[#11B6F0]/30`}>
            +{selected?.callingCode}
            <ChevronDownIcon className="size-4 opacity-60" />
          </div>
        </div>
        <input id={id} name={id} type="tel" inputMode="numeric" required={required}
          value={number} onChange={(e) => setNumber(cleanNumber(e.target.value))}
          aria-invalid={!!errors}
          className={inputClass} />
      </div>
      <FieldError messages={errors} />
    </div>
  );
}
