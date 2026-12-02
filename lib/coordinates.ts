import { z } from "zod";

// Límites aproximados de Honduras (incluye islas de la Bahía y Cisne).
// Sirven para detectar coordenadas invertidas o de otro país, y para limitar el mapa.
export const HONDURAS_BOUNDS = { minLat: 12.5, maxLat: 18, minLng: -90, maxLng: -83 };

// "15.50417, -88.02500" → { latitude, longitude }; si no tiene esa forma → null
export function parseCoordinates(value: string) {
  const match = value.trim().match(/^(-?\d{1,3}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)$/);
  return match ? { latitude: Number(match[1]), longitude: Number(match[2]) } : null;
}

export function isInHonduras({ latitude, longitude }: { latitude: number; longitude: number }) {
  return (
    latitude >= HONDURAS_BOUNDS.minLat && latitude <= HONDURAS_BOUNDS.maxLat &&
    longitude >= HONDURAS_BOUNDS.minLng && longitude <= HONDURAS_BOUNDS.maxLng
  );
}

// Campo opcional para Zod: recibe lo que se copia de Google Maps ("15.50417, -88.02500")
// o lo que llena el mapa, y lo convierte en { latitude, longitude }. Vacío → los dos en null.
export const coordinatesField = z
  .string()
  .trim()
  .transform((value, ctx) => {
    if (value === "") return { latitude: null, longitude: null };

    const point = parseCoordinates(value);
    if (!point) {
      ctx.addIssue({ code: "custom", message: "Pega las coordenadas así: 15.50417, -88.02500" });
      return z.NEVER;
    }

    if (!isInHonduras(point)) {
      ctx.addIssue({
        code: "custom",
        message: "Esas coordenadas no están en Honduras (¿están invertidas?).",
      });
      return z.NEVER;
    }

    return point;
  });

// Para llenar el campo al editar: 15.50417, -88.025 → "15.50417, -88.025"
export function formatCoordinates(latitude: number | null, longitude: number | null) {
  return latitude === null || longitude === null ? "" : `${latitude}, ${longitude}`;
}

// Enlace para abrir el punto en Google Maps (fichas del cliente, contrato y nodo)
export function mapsUrl(latitude: number, longitude: number) {
  return `https://www.google.com/maps?q=${latitude},${longitude}`;
}

// Mapa de Google para un <iframe> (no pide clave). No es una API oficial:
// si un día deja de funcionar, se cambia solo aquí.
export function mapsEmbedUrl(latitude: number, longitude: number) {
  return `https://www.google.com/maps?q=${latitude},${longitude}&z=16&output=embed`;
}
