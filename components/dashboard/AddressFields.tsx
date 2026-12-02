import type { Locations } from "@/lib/locations";
import LocationPicker from "@/components/dashboard/LocationPicker";
import MunicipalitySelect from "@/components/dashboard/MunicipalitySelect";
import { FieldError, inputClass, labelClass } from "@/components/dashboard/FormControls";

// Campos de una dirección (los mismos nombres que usa la Server Action)
export type AddressField =
  | "departmentCode"
  | "municipalityCode"
  | "sector"
  | "neighborhood"
  | "reference"
  | "coordinates";

type Props = {
  locations: Locations;
  values: Partial<Record<AddressField, string>>;
  errors: Partial<Record<AddressField, string[]>>;
};

// Campos de dirección. Devuelve celdas sueltas: va dentro de una cuadrícula
// de 2 columnas (fieldset de CustomerForm o formulario de AddressDialog).
export default function AddressFields({ locations, values, errors }: Props) {
  return (
    <>
      <MunicipalitySelect
        locations={locations}
        defaultDepartmentCode={values.departmentCode}
        defaultMunicipalityCode={values.municipalityCode}
        errors={errors.municipalityCode}
      />

      <div>
        <label htmlFor="sector" className={labelClass}>Sector</label>
        <input id="sector" name="sector" maxLength={100}
          defaultValue={values.sector} aria-invalid={!!errors.sector}
          className={inputClass} />
        <FieldError messages={errors.sector} />
      </div>

      <div>
        <label htmlFor="neighborhood" className={labelClass}>Colonia / barrio / aldea *</label>
        <input id="neighborhood" name="neighborhood" required maxLength={150}
          defaultValue={values.neighborhood} aria-invalid={!!errors.neighborhood}
          className={inputClass} />
        <FieldError messages={errors.neighborhood} />
      </div>

      <div className="sm:col-span-2">
        <label htmlFor="reference" className={labelClass}>Referencia</label>
        <textarea id="reference" name="reference" rows={3} maxLength={500}
          placeholder="Frente a la pulpería…"
          defaultValue={values.reference} aria-invalid={!!errors.reference}
          className={inputClass} />
        <FieldError messages={errors.reference} />
      </div>

      <LocationPicker defaultValue={values.coordinates} errors={errors.coordinates} />
    </>
  );
}
