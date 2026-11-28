"use client";

import { useState } from "react";
import { ArrowRight, LocateFixed, MapPin } from "lucide-react";
import type { Place } from "@/lib/places";
import { usePlaceSearch } from "../hooks/use-place-search";
import { Modal } from "./modal";

const GEOLOCATION_TIMEOUT_MS = 8_000;
const GEOLOCATION_DENIED =
  "Location access was denied or unavailable. Search for your city instead.";
const GEOLOCATION_UNSUPPORTED =
  "This browser cannot share a location. Search for your city instead.";

/**
 * Location picker: city shortcuts, debounced search and optional device
 * location. Geolocation is requested only after the visitor presses the
 * button, and failures are announced inside the dialog.
 */
export function LocationDialog({
  onSelect,
  onClose,
}: {
  onSelect: (place: Pick<Place, "name" | "latitude" | "longitude">) => void;
  onClose: () => void;
}) {
  const { query, setQuery, places, searching } = usePlaceSearch();
  const [locationError, setLocationError] = useState("");

  function useDeviceLocation() {
    if (!navigator.geolocation) {
      setLocationError(GEOLOCATION_UNSUPPORTED);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) =>
        onSelect({
          name: "My location",
          latitude: coords.latitude,
          longitude: coords.longitude,
        }),
      () => setLocationError(GEOLOCATION_DENIED),
      { timeout: GEOLOCATION_TIMEOUT_MS },
    );
  }

  return (
    <Modal
      eyebrow="YOUR LOCATION"
      title="Where are you today?"
      className="location-modal"
      onClose={onClose}
    >
      <div className="search-field">
        <MapPin size={17} aria-hidden="true" />
        <label className="sr-only" htmlFor="location-search">
          Search city or neighbourhood
        </label>
        <input
          id="location-search"
          type="search"
          data-autofocus
          autoComplete="off"
          placeholder="Search city or neighbourhood"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
      <button
        type="button"
        className="detect-button"
        onClick={useDeviceLocation}
      >
        <LocateFixed size={17} aria-hidden="true" /> Use my current location
      </button>
      {locationError && (
        <p className="dialog-error" role="alert">
          {locationError}
        </p>
      )}
      <div className="place-list" aria-live="polite" aria-busy={searching}>
        {places.map((place) => (
          <button type="button" key={place.id} onClick={() => onSelect(place)}>
            <MapPin size={16} aria-hidden="true" />
            <span>
              <strong>{place.name}</strong>
              <small>{place.region}</small>
            </span>
            <ArrowRight size={15} aria-hidden="true" />
          </button>
        ))}
        {searching && <p>Searching…</p>}
        {!searching && places.length === 0 && (
          <p>No matching locations found.</p>
        )}
      </div>
    </Modal>
  );
}
