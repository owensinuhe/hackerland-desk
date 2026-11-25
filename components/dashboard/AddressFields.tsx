import type { Locations } from "@/lib/locations";
import MunicipalitySelect from "@/components/dashboard/MunicipalitySelect";
import { FieldError, inputClass, labelClass } from "@/components/dashboard/FormControls";

// Campos de una dirección (los mismos nombres que usa la Server Action)
export type AddressField =
  | "departmentCode"
  | "municipalityCode"
  | "neighborhood"
  | "sector"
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
        <label htmlFor="neighborhood" className={labelClass}>Colonia / barrio / aldea *</label>
        <input id="neighborhood" name="neighborhood" required maxLength={150}
          defaultValue={values.neighborhood} aria-invalid={!!errors.neighborhood}
          className={inputClass} />
        <FieldError messages={errors.neighborhood} />
      </div>

      <div>
        <label htmlFor="sector" className={labelClass}>Sector</label>
        <input id="sector" name="sector" maxLength={100}
          defaultValue={values.sector} aria-invalid={!!errors.sector}
          className={inputClass} />
        <FieldError messages={errors.sector} />
      </div>

      <div className="sm:col-span-2">
        <label htmlFor="reference" className={labelClass}>Referencia</label>
        <textarea id="reference" name="reference" rows={3} maxLength={500}
          placeholder="Frente a la pulpería…"
          defaultValue={values.reference} aria-invalid={!!errors.reference}
          className={inputClass} />
        <FieldError messages={errors.reference} />
      </div>

      <div className="sm:col-span-2">
        <label htmlFor="coordinates" className={labelClass}>Coordenadas</label>
        <input id="coordinates" name="coordinates" maxLength={60}
          placeholder="15.50417, -88.02500"
          defaultValue={values.coordinates} aria-invalid={!!errors.coordinates}
          aria-describedby="coordinates-help"
          className={inputClass} />
        <p id="coordinates-help" className="mt-1 text-xs opacity-70">
          Opcional. En Google Maps, haz clic derecho sobre la casa y luego clic en los números para copiarlos.
        </p>
        <FieldError messages={errors.coordinates} />
      </div>
    </>
  );
}