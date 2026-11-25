import { z } from "zod";

// Límites aproximados de Honduras (incluye islas de la Bahía y Cisne).
// Sirven para detectar coordenadas invertidas o de otro país.
const BOUNDS = { minLat: 12.5, maxLat: 18, minLng: -90, maxLng: -83 };

// Campo opcional para Zod: recibe lo que se copia de Google Maps ("15.50417, -88.02500")
// y lo convierte en { latitude, longitude }. Vacío → los dos en null.
export const coordinatesField = z
  .string()
  .trim()
  .transform((value, ctx) => {
    if (value === "") return { latitude: null, longitude: null };

    const match = value.match(/^(-?\d{1,3}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)$/);
    if (!match) {
      ctx.addIssue({ code: "custom", message: "Pega las coordenadas así: 15.50417, -88.02500" });
      return z.NEVER;
    }

    const latitude = Number(match[1]);
    const longitude = Number(match[2]);
    if (
      latitude < BOUNDS.minLat || latitude > BOUNDS.maxLat ||
      longitude < BOUNDS.minLng || longitude > BOUNDS.maxLng
    ) {
      ctx.addIssue({
        code: "custom",
        message: "Esas coordenadas no están en Honduras (¿están invertidas?).",
      });
      return z.NEVER;
    }

    return { latitude, longitude };
  });

// Para llenar el campo al editar: 15.50417, -88.025 → "15.50417, -88.025"
export function formatCoordinates(latitude: number | null, longitude: number | null) {
  return latitude === null || longitude === null ? "" : `${latitude}, ${longitude}`;
}

// Enlace para abrir el punto en Google Maps (detalle del cliente y del nodo)
export function mapsUrl(latitude: number, longitude: number) {
  return `https://www.google.com/maps?q=${latitude},${longitude}`;
}