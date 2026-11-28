import { Cloud } from "lucide-react";
import { aqiLevel, aqiPosition, formatHour, type AirData } from "@/lib/air";
import type { StationReading } from "@/lib/stations";

function StationSummary({
  station,
  air,
}: {
  station: StationReading;
  air: AirData | null;
}) {
  return (
    <>
      <div className="station-reading">
        <strong>{Math.round(station.pm25)}</strong>
        <div>
          <span>µg/m³</span>
          <b>Measured PM₂.₅</b>
        </div>
      </div>
      <p className="station-name">{station.station}</p>
      <p className="aqi-note">
        {station.distanceKm.toFixed(1)} km from your selected location · Updated{" "}
        {formatHour(station.updatedAt)} IST
      </p>
      <div className="card-footer">
        <span>CPCB station data</span>
        <span>
          {air
            ? `Model forecast: ${Math.round(air.aqi)} US AQI`
            : "Forecast unavailable"}
        </span>
      </div>
    </>
  );
}

function ForecastSummary({ air }: { air: AirData }) {
  const level = aqiLevel(air.aqi);
  return (
    <>
      <div className="aqi-reading">
        <strong>{Math.round(air.aqi)}</strong>
        <div>
          <span>US AQI · forecast</span>
          <b>{level.label}</b>
        </div>
      </div>
      <div className="aqi-track" aria-hidden="true">
        <span style={{ left: aqiPosition(air.aqi) + "%" }} />
      </div>
      <div className="aqi-scale" aria-hidden="true">
        <span>Good</span>
        <span>Moderate</span>
        <span>Unhealthy</span>
        <span>Hazardous</span>
      </div>
      <p className="aqi-note">
        {level.note} No recent station reading within 30 km.
      </p>
      <div className="card-footer">
        <span>
          PM₂.₅ <b>{Math.round(air.pm25)} µg/m³</b>
        </span>
        <span>Updated {formatHour(air.observedAt)}</span>
      </div>
    </>
  );
}

/**
 * Current conditions. A recent nearby station measurement is preferred; the
 * modelled forecast is shown, clearly labelled, when no station qualifies.
 */
export function AirStatusCard({
  air,
  station,
  loading,
}: {
  air: AirData | null;
  station: StationReading | null;
  loading: boolean;
}) {
  return (
    <section className="aqi-card" aria-label="Current air conditions">
      <div className="section-top">
        <span className="section-kicker">
          <span className="live-dot" aria-hidden="true" />{" "}
          {station ? "NEARBY STATION" : "MODEL FORECAST"}
        </span>
        <Cloud size={22} aria-hidden="true" />
      </div>
      {station ? (
        <StationSummary station={station} air={air} />
      ) : loading ? (
        <div className="loading-block" role="status">
          Checking air conditions…
        </div>
      ) : air ? (
        <ForecastSummary air={air} />
      ) : (
        <div className="loading-block" role="status">
          Air data could not be loaded.
        </div>
      )}
    </section>
  );
}
