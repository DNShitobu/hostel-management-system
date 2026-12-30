"use client";

import { useState } from "react";
import { Map } from "./Map";

/** Optional coordinates: current location, a tap on the map, or typed numbers. */
export function LocationPicker({ latitude = "", longitude = "" }: { latitude?: string; longitude?: string }) {
  const [lat, setLat] = useState(latitude);
  const [lng, setLng] = useState(longitude);
  const [problem, setProblem] = useState("");
  const set = (p: { lat: number; lng: number }) => {
    setLat(p.lat.toFixed(6));
    setLng(p.lng.toFixed(6));
    setProblem("");
  };
  const valid = lat !== "" && lng !== "" && Math.abs(Number(lat)) <= 90 && Math.abs(Number(lng)) <= 180;

  return (
    <fieldset className="stack">
      <legend className="font-semibold">Map location (optional)</legend>
      <p className="hint">
        Students see only the general area. Stand at the property and use your location, or tap the map.
      </p>
      <button
        type="button"
        className="button-quiet"
        onClick={() =>
          navigator.geolocation.getCurrentPosition(
            (pos) => set({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
            () => setProblem("We could not get your location. Tap the map or type the numbers."),
          )
        }
      >
        Use my current location
      </button>
      {problem && <p role="alert" className="notice-bad">{problem}</p>}
      <div className="grid grid-cols-2 gap-2">
        <label>
          Latitude
          <input name="latitude" inputMode="decimal" value={lat} onChange={(e) => setLat(e.target.value)} />
        </label>
        <label>
          Longitude
          <input name="longitude" inputMode="decimal" value={lng} onChange={(e) => setLng(e.target.value)} />
        </label>
      </div>
      <Map point={valid ? { lat: Number(lat), lng: Number(lng) } : null} onPick={set} />
      {(lat || lng) && (
        <button type="button" className="link" onClick={() => { setLat(""); setLng(""); }}>
          Remove location
        </button>
      )}
    </fieldset>
  );
}
