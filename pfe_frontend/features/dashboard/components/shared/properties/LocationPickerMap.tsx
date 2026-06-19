"use client";

import { useEffect, useMemo } from "react";
import { MapContainer } from "react-leaflet/MapContainer";
import { Marker } from "react-leaflet/Marker";
import { TileLayer } from "react-leaflet/TileLayer";
import { useMap, useMapEvents } from "react-leaflet/hooks";
import type { LatLngLiteral, LeafletEvent, LeafletMouseEvent } from "leaflet";
import L from "leaflet";

type LocationPickerMapProps = {
  latitude: number | null;
  longitude: number | null;
  zoom?: number;
  onSelect: (coords: { lat: number; lng: number }) => void;
};

const TUNISIA_CENTER: LatLngLiteral = { lat: 34.0, lng: 9.0 };
const DEFAULT_ZOOM = 6;

const markerIcon = L.icon({
  iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
  iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
  shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

// Renders the map click handler component.
function MapClickHandler({
  onSelect,
}: {
  onSelect: (coords: { lat: number; lng: number }) => void;
}) {
  useMapEvents({
    click(event: LeafletMouseEvent) {
      onSelect({
        lat: event.latlng.lat,
        lng: event.latlng.lng,
      });
    },
  });

  return null;
}

// Renders the keep map centered component.
function KeepMapCentered({
  center,
  zoom,
}: {
  center: LatLngLiteral;
  zoom: number;
}) {
  const map = useMap();

  useEffect(() => {
    map.setView(center, zoom, { animate: false });
  }, [map, center, zoom]);

  return null;
}

// Renders the location picker map component.
export default function LocationPickerMap({
  latitude,
  longitude,
  zoom = DEFAULT_ZOOM,
  onSelect,
}: LocationPickerMapProps) {
  const markerPosition = useMemo(() => {
    if (latitude == null || longitude == null) return null;
    return { lat: latitude, lng: longitude } satisfies LatLngLiteral;
  }, [latitude, longitude]);

  const center = markerPosition ?? TUNISIA_CENTER;
  const viewZoom = markerPosition ? Math.max(zoom, 14) : DEFAULT_ZOOM;

  return (
    <MapContainer center={center} zoom={viewZoom} className="h-full w-full" scrollWheelZoom>
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      <KeepMapCentered center={center} zoom={viewZoom} />
      <MapClickHandler onSelect={onSelect} />

      {markerPosition ? (
        <Marker
          icon={markerIcon}
          draggable
          position={markerPosition}
          eventHandlers={{
            dragend(event: LeafletEvent) {
              // Handles next.
              const next = (event.target as L.Marker).getLatLng();
              onSelect({ lat: next.lat, lng: next.lng });
            },
          }}
        />
      ) : null}
    </MapContainer>
  );
}
