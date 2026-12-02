"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import type { Map as LeafletMap, Marker } from "leaflet";
import { MapIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { HONDURAS_BOUNDS, isInHonduras, parseCoordinates } from "@/lib/coordinates";
import { FieldError, inputClass, labelClass } from "@/components/dashboard/FormControls";

type Props = {
  defaultValue?: string; // "15.50417, -88.025" (vacío = sin punto)
  errors?: string[];
};

// Centro aproximado de Honduras, para cuando todavía no hay punto
const HONDURAS_CENTER: [number, number] = [14.75, -86.6];

// Mismo formato que se pega de Google Maps
const format = (lat: number, lng: number) => `${lat.toFixed(6)}, ${lng.toFixed(6)}`;

// Campo "Coordenadas" + mapa de OpenStreetMap para elegir el punto.
// Clic en el mapa o arrastrar el marcador llena el campo; también se puede pegar a mano.
// El servidor valida el campo igual que siempre (coordinatesField).
// Devuelve una celda de 2 columnas para la cuadrícula del formulario.
export default function LocationPicker({ defaultValue = "", errors }: Props) {
  const [value, setValue] = useState(defaultValue);
  const [showMap, setShowMap] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);
  // Último valor y función para mover el marcador, para usarlos fuera del efecto
  const valueRef = useRef(defaultValue);
  const placeRef = useRef<((lat: number, lng: number) => void) | null>(null);

  function update(text: string) {
    valueRef.current = text;
    setValue(text);
  }

  // Si se escriben o pegan coordenadas válidas, el marcador se mueve ahí
  function handleChange(text: string) {
    update(text);
    const point = parseCoordinates(text);
    if (point && isInHonduras(point)) placeRef.current?.(point.latitude, point.longitude);
  }

  useEffect(() => {
    if (!showMap) return;

    let cancelled = false;
    let map: LeafletMap | null = null;
    let observer: ResizeObserver | null = null;

    // Leaflet usa window: se carga solo en el navegador
    import("leaflet").then((mod) => {
      const L = ("default" in mod ? mod.default : mod) as typeof import("leaflet");
      const container = containerRef.current;
      if (cancelled || !container) return;

      const { minLat, maxLat, minLng, maxLng } = HONDURAS_BOUNDS;
      const created = L.map(container, {
        maxBounds: L.latLngBounds([minLat, minLng], [maxLat, maxLng]).pad(0.2),
        minZoom: 6,
      });
      map = created;

      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).addTo(created);

      // Marcador sin imágenes (divIcon): un círculo, así no hay problemas de rutas con el bundler
      const icon = L.divIcon({
        className: "",
        html: '<span style="display:block;width:18px;height:18px;border-radius:9999px;background:#005595;border:3px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,.5)"></span>',
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      });

      let marker: Marker | null = null;
      const setMarker = (lat: number, lng: number) => {
        if (marker) {
          marker.setLatLng([lat, lng]);
          return;
        }
        marker = L.marker([lat, lng], { icon, draggable: true, title: "Arrastra para ajustar" }).addTo(created);
        marker.on("dragend", () => {
          const point = marker!.getLatLng();
          update(format(point.lat, point.lng));
        });
      };

      placeRef.current = (lat, lng) => {
        setMarker(lat, lng);
        created.setView([lat, lng], Math.max(created.getZoom(), 16));
      };

      // Punto inicial: el del campo (al editar) o todo Honduras
      const start = parseCoordinates(valueRef.current);
      if (start && isInHonduras(start)) {
        created.setView([start.latitude, start.longitude], 16);
        setMarker(start.latitude, start.longitude);
      } else {
        created.setView(HONDURAS_CENTER, 7);
      }

      created.on("click", (e) => {
        setMarker(e.latlng.lat, e.latlng.lng);
        update(format(e.latlng.lat, e.latlng.lng));
      });

      // Dentro de un modal el tamaño cambia al abrirse: el mapa se reacomoda
      observer = new ResizeObserver(() => created.invalidateSize());
      observer.observe(container);
    });

    return () => {
      cancelled = true;
      observer?.disconnect();
      map?.remove();
      placeRef.current = null;
    };
  }, [showMap]);

  return (
    <div className="sm:col-span-2">
      <label htmlFor="coordinates" className={labelClass}>Coordenadas</label>
      <input id="coordinates" name="coordinates" maxLength={60}
        placeholder="15.50417, -88.02500"
        value={value} onChange={(e) => handleChange(e.target.value)}
        aria-invalid={!!errors} aria-describedby="coordinates-help"
        className={inputClass} />
      <p id="coordinates-help" className="mt-1 text-xs opacity-70">
        Opcional. Haz clic en el mapa o arrastra el marcador. También puedes pegar las coordenadas
        de Google Maps (clic derecho sobre el punto y luego clic en los números).
      </p>
      <FieldError messages={errors} />

      {showMap ? (
        // isolate: los controles del mapa no se montan sobre la barra superior ni los modales
        <div className="relative isolate mt-3">
          <div
            ref={containerRef}
            role="application"
            aria-label="Mapa para elegir la ubicación"
            className="h-72 w-full overflow-hidden rounded-md border border-neutral-300"
          />
          <button
            type="button"
            onClick={() => setShowMap(false)}
            title="Quitar el mapa"
            className="absolute right-2 top-2 z-[1000] flex size-8 items-center justify-center rounded-md border border-neutral-300 bg-white text-neutral-900 shadow hover:bg-neutral-100"
          >
            <XMarkIcon className="size-5" aria-hidden="true" />
            <span className="sr-only">Quitar el mapa</span>
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setShowMap(true)}
          className="mt-2 inline-flex items-center gap-1 rounded-md px-2 py-1 text-sm font-medium text-[#005595] hover:bg-black/10 dark:text-[#11B6F0] dark:hover:bg-white/10"
        >
          <MapIcon className="size-4" aria-hidden="true" />
          Elegir en el mapa
        </button>
      )}
    </div>
  );
}
