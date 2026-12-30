"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef } from "react";

type Point = { lat: number; lng: number };

/** OpenStreetMap through Leaflet. `radius` draws an area in metres; without it, a pin. */
export function Map({ point, radius, onPick }: { point: Point | null; radius?: number; onPick?: (p: Point) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const pick = useRef(onPick);
  pick.current = onPick;

  useEffect(() => {
    let cancelled = false;
    let map: import("leaflet").Map | undefined;
    import("leaflet").then((L) => {
      if (cancelled || !box.current) return;
      map = L.map(box.current).setView(point ?? { lat: 7.9, lng: -1.0 }, point ? 14 : 6);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: "&copy; OpenStreetMap contributors",
      }).addTo(map);
      if (point) {
        if (radius) L.circle(point, { radius, color: "#0f5c4d" }).addTo(map);
        else L.circleMarker(point, { radius: 9, color: "#ffffff", weight: 3, fillColor: "#0f5c4d", fillOpacity: 1 }).addTo(map);
      }
      map.on("click", (e) => pick.current?.({ lat: e.latlng.lat, lng: e.latlng.lng }));
    });
    return () => {
      cancelled = true;
      map?.remove();
    };
  }, [point?.lat, point?.lng, radius]);

  return <div ref={box} className="h-72 w-full rounded-xl border border-line" role="region" aria-label="Map" />;
}
