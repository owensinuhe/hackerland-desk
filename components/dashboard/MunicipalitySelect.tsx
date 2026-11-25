"use client";

import { useState } from "react";
import type { Locations } from "@/lib/locations";
import { FieldError, inputClass, labelClass } from "@/components/dashboard/FormControls";

type Props = {
  locations: Locations;
  defaultDepartmentCode?: string;
  defaultMunicipalityCode?: string;
  errors?: string[]; // errores de municipalityCode
};

// Dos listas: departamento → municipio. Devuelve dos celdas para que el formulario
// las acomode en su propia cuadrícula. Solo se guarda municipalityCode.
export default function MunicipalitySelect({
  locations,
  defaultDepartmentCode,
  defaultMunicipalityCode = "",
  errors,
}: Props) {
  // Al editar solo se conoce el municipio: su código empieza con el del departamento ("0501" → "05")
  const [departmentCode, setDepartmentCode] = useState(
    defaultDepartmentCode || defaultMunicipalityCode.slice(0, 2),
  );

  const options = locations.municipalities.filter((m) => m.departmentCode === departmentCode);
  // Si se cambió de departamento, el municipio anterior ya no aplica
  const municipalityDefault = defaultMunicipalityCode.startsWith(departmentCode)
    ? defaultMunicipalityCode
    : "";

  return (
    <>
      <div>
        <label htmlFor="departmentCode" className={labelClass}>Departamento *</label>
        <select id="departmentCode" name="departmentCode" required
          value={departmentCode}
          onChange={(e) => setDepartmentCode(e.target.value)}
          className={inputClass}>
          <option value="" disabled>Elige un departamento</option>
          {locations.departments.map((d) => (
            <option key={d.code} value={d.code}>{d.name}</option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="municipalityCode" className={labelClass}>Municipio *</label>
        {/* key: al cambiar de departamento la lista se vuelve a armar desde cero */}
        <select key={departmentCode} id="municipalityCode" name="municipalityCode" required
          disabled={!departmentCode}
          defaultValue={municipalityDefault}
          aria-invalid={!!errors}
          className={inputClass}>
          <option value="" disabled>
            {departmentCode ? "Elige un municipio" : "Primero elige un departamento"}
          </option>
          {options.map((m) => (
            <option key={m.code} value={m.code}>{m.name}</option>
          ))}
        </select>
        <FieldError messages={errors} />
      </div>
    </>
  );
}