"use client";

import { useCallback, useEffect, useState } from "react";
import type { AirData } from "@/lib/air";
import { loadAir } from "@/lib/air-client";
import { REFRESH_INTERVAL_MS } from "@/lib/constants";
import { loadNearbyStation, type StationReading } from "@/lib/stations";

const FORECAST_ERROR =
  "Forecast is unavailable right now. Nearby station data may still be available.";

type LocationKey = `${number},${number}`;
type Loaded<T> = {
  key: LocationKey;
  refresh: number;
  value: T | null;
  loadedAt: number;
};

function stamp<T>(
  key: LocationKey,
  refresh: number,
  value: T | null,
): Loaded<T> {
  return { key, refresh, value, loadedAt: Date.now() };
}

/** Increments on a timer and whenever the tab becomes visible again. */
function useRefreshTick() {
  const [tick, setTick] = useState(0);
  const refresh = useCallback(() => setTick((value) => value + 1), []);
  useEffect(() => {
    const timer = window.setInterval(refresh, REFRESH_INTERVAL_MS);
    const onVisibility = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [refresh]);
  return { tick, refresh };
}

/**
 * Loads the modelled forecast and the nearest station reading for a location.
 * Results are tagged with the location they belong to, so another city's
 * readings are never shown while a new location is loading.
 */
export function useAirData(latitude: number, longitude: number) {
  const { tick, refresh } = useRefreshTick();
  const key: LocationKey = `${latitude},${longitude}`;
  const [air, setAir] = useState<Loaded<AirData> & { failed: boolean }>();
  const [station, setStation] = useState<Loaded<StationReading>>();

  useEffect(() => {
    const controller = new AbortController();
    loadAir(latitude, longitude, controller.signal)
      .then((value) => setAir({ ...stamp(key, tick, value), failed: false }))
      .catch(() => {
        if (!controller.signal.aborted)
          setAir({ ...stamp<AirData>(key, tick, null), failed: true });
      });
    return () => controller.abort();
  }, [latitude, longitude, key, tick]);

  useEffect(() => {
    const controller = new AbortController();
    loadNearbyStation(latitude, longitude, controller.signal)
      .then((value) => setStation(stamp(key, tick, value)))
      .catch(() => {
        if (!controller.signal.aborted)
          setStation(stamp<StationReading>(key, tick, null));
      });
    return () => controller.abort();
  }, [latitude, longitude, key, tick]);

  const currentAir = air?.key === key ? air : undefined;
  const currentStation = station?.key === key ? station : undefined;
  return {
    air: currentAir?.value ?? null,
    station: currentStation?.value ?? null,
    /** When the forecast arrived; used to hide hours that have passed. */
    loadedAt: currentAir?.loadedAt ?? 0,
    // Loading means "no result yet for this location"; background refreshes
    // keep showing the previous reading instead of flashing a spinner.
    loading: !currentAir,
    stationLoading: !currentStation,
    error:
      currentAir?.failed && currentAir.refresh === tick ? FORECAST_ERROR : "",
    refresh,
  };
}
