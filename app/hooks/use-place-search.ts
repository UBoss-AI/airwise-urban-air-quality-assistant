"use client";

import { useEffect, useState } from "react";
import { PLACE_SEARCH_DEBOUNCE_MS } from "@/lib/constants";
import { CITY_SHORTCUTS, type Place } from "@/lib/places";

/**
 * Debounced location search. An empty query shows the city shortcuts, and a
 * superseded request is cancelled so stale results never replace newer ones.
 */
export function usePlaceSearch() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<{ query: string; places: Place[] }>();
  const trimmed = query.trim();

  useEffect(() => {
    if (!trimmed) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      fetch("/api/places?name=" + encodeURIComponent(trimmed), {
        signal: controller.signal,
      })
        .then((response) => response.json() as Promise<{ places?: Place[] }>)
        .then((data) =>
          setResults({ query: trimmed, places: data.places ?? [] }),
        )
        .catch(() => {
          if (!controller.signal.aborted)
            setResults({ query: trimmed, places: [] });
        });
    }, PLACE_SEARCH_DEBOUNCE_MS);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [trimmed]);

  const searching = Boolean(trimmed) && results?.query !== trimmed;
  const places = !trimmed
    ? CITY_SHORTCUTS
    : results?.query === trimmed
      ? results.places
      : [];
  return { query, setQuery, places, searching };
}
