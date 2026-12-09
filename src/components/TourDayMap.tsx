"use client";

import "leaflet/dist/leaflet.css";
import L from "leaflet";
import { useEffect, useRef } from "react";
import type { Stop } from "@/lib/itinerary";

/** Swap this (and ATTRIBUTION) for a commercial tile provider if traffic grows. */
const TILE_URL = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
const ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function pinIcon(stop: Stop, selected: boolean) {
  const venue = stop.kind === "venue";
  const size = venue ? 38 : 30;
  const color = venue ? "#571c2b" : "#435245";
  return L.divIcon({
    className: "",
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
    tooltipAnchor: [0, -size / 2],
    html: `<span style="width:${size}px;height:${size}px;background:${color};${
      selected ? "box-shadow:0 0 0 4px #ecc63f;" : "box-shadow:0 1px 4px rgba(0,0,0,.35);"
    }" class="flex items-center justify-center rounded-full border-2 border-white font-dm-sans text-[13px] text-white">${stop.pin}</span>`,
  });
}

export function TourDayMap({
  stops,
  selectedPin,
  onSelect,
}: {
  stops: Stop[];
  selectedPin: number | null;
  onSelect: (pin: number) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const markersRef = useRef(new Map<number, L.Marker>());
  const onSelectRef = useRef(onSelect);

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  // Create the map once.
  useEffect(() => {
    if (!containerRef.current) return;
    const map = L.map(containerRef.current, { scrollWheelZoom: false });
    L.tileLayer(TILE_URL, { attribution: ATTRIBUTION, maxZoom: 19 }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  // Redraw pins when the stops change, and fit them all in view.
  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    markersRef.current.clear();
    const located = stops.filter((s) => s.pin !== null && s.lat !== null && s.lng !== null);
    for (const stop of located) {
      const marker = L.marker([stop.lat!, stop.lng!], {
        icon: pinIcon(stop, false),
        title: `${stop.pin}. ${stop.name}`,
        alt: `${stop.pin}. ${stop.name}`,
        keyboard: true,
        zIndexOffset: stop.kind === "venue" ? 1000 : 0,
      })
        .bindTooltip(`<strong>${stop.pin}. ${escapeHtml(stop.name)}</strong><br>${escapeHtml(stop.time)}`, { direction: "top" })
        .on("click", () => onSelectRef.current(stop.pin!));
      marker.addTo(layer);
      markersRef.current.set(stop.pin!, marker);
    }
    if (located.length > 0) {
      map.fitBounds(L.latLngBounds(located.map((s) => [s.lat!, s.lng!] as [number, number])), { padding: [36, 36], maxZoom: 16 });
    }
  }, [stops]);

  // Highlight and focus the selected stop.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    for (const [pin, marker] of markersRef.current) {
      const stop = stops.find((s) => s.pin === pin);
      if (stop) marker.setIcon(pinIcon(stop, pin === selectedPin));
    }
    const marker = selectedPin !== null ? markersRef.current.get(selectedPin) : undefined;
    if (marker) {
      map.panTo(marker.getLatLng(), { animate: true });
      marker.openTooltip();
    }
  }, [selectedPin, stops]);

  return <div ref={containerRef} className="h-full w-full" />;
}
