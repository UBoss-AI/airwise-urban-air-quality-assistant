import { Activity, Home, TrainFront } from "lucide-react";
import { aqiLevel, formatHour, type AirData } from "@/lib/air";
import {
  ASSUMED_KM_PER_LITRE,
  COMMUTE_DAYS_PER_WEEK,
  PETROL_KG_CO2_PER_LITRE,
} from "@/lib/constants";
import type { DailyPlan } from "@/lib/plan";
import type { Profile } from "@/lib/profile";
import type { StationReading } from "@/lib/stations";
import { PageTitle, PlanRow } from "./cards";

const PRIVATE_VEHICLE_DETAIL =
  "If practical, choose metro, bus, shared travel or an electric vehicle. Trip emissions depend on energy source, mode and occupancy.";
const OTHER_TRAVEL_DETAIL =
  "Batch errands where possible. Metro, bus, cycling and electric mobility can reduce private petrol trips. No route is pollution free.";
const SENSITIVE_DETAIL =
  "Your household includes people who may be more sensitive. Keep children and older adults away from strenuous outdoor activity when the air is poor.";
const GENERAL_ACTIVITY_DETAIL =
  "Shorter sessions and quieter routes can reduce time spent near traffic.";
const INDOOR_DETAIL =
  "Avoid incense, candles and indoor smoking. Use extraction while cooking and a HEPA purifier if one is available and sized for the room.";

function formatWindowHour(hour: number): string {
  return `${hour}:00`;
}

function ConditionsSummary({
  air,
  station,
}: {
  air: AirData | null;
  station: StationReading | null;
}) {
  const reading = station
    ? `${Math.round(station.pm25)} µg/m³ PM₂.₅`
    : air
      ? `${Math.round(air.aqi)} US AQI forecast`
      : "Checking…";
  const context = station
    ? `${station.station} · ${station.distanceKm.toFixed(1)} km away`
    : air
      ? aqiLevel(air.aqi).label
      : "Live outlook";
  return (
    <div>
      <span className="eyebrow">CURRENT CONDITIONS</span>
      <strong>{reading}</strong>
      <span>{context}</span>
    </div>
  );
}

function ImpactCalculation({
  profile,
  plan,
}: {
  profile: Profile;
  plan: DailyPlan | null;
}) {
  return (
    <section className="white-card calculation">
      <div>
        <span className="eyebrow">IMPACT, EXPLAINED</span>
        <h2>What changes when you skip a car trip?</h2>
        <p>
          Estimated petrol car tailpipe CO₂ for your round trip. This is a
          scenario, not a measured saving.
        </p>
      </div>
      <div className="calculation-value">
        <strong>{plan?.impact.label ?? "—"}</strong>
        <span>
          {plan?.impact.weeklyKg.toFixed(1) ?? "—"} kg over{" "}
          {COMMUTE_DAYS_PER_WEEK} commute days
        </span>
      </div>
      <div className="formula">
        {profile.oneWayKm} km one way × 2 ÷ assumed {ASSUMED_KM_PER_LITRE} km/L
        × {PETROL_KG_CO2_PER_LITRE} kg CO₂/L petrol
      </div>
      <p className="small-note">
        This counts tailpipe CO₂ only. It excludes vehicle production,
        electricity generation, transit emissions and changes in personal
        exposure. The {PETROL_KG_CO2_PER_LITRE} kg/L factor is derived from the
        US EPA gasoline emissions factor.
      </p>
    </section>
  );
}

/** The personalised plan: conditions, travel window, steps and impact. */
export function PlanView({
  profile,
  air,
  station,
  plan,
}: {
  profile: Profile;
  air: AirData | null;
  station: StationReading | null;
  plan: DailyPlan | null;
}) {
  const privateVehicle =
    profile.commute === "car" || profile.commute === "two-wheeler";
  return (
    <>
      <PageTitle
        eyebrow="MADE FOR YOUR DAY"
        title="Your personal clean-air plan"
        description="Practical choices shaped by your household, travel and live conditions."
      />
      <div className="plan-summary">
        <ConditionsSummary air={air} station={station} />
        <div>
          <span className="eyebrow">YOUR TRAVEL WINDOW</span>
          <strong>
            {formatWindowHour(profile.departStart)} –{" "}
            {formatWindowHour(profile.departEnd)}
          </strong>
          <span>Local time in India</span>
        </div>
        <div>
          <span className="eyebrow">LOWER PM₂.₅ OPTION</span>
          <strong>
            {plan?.departure
              ? formatHour(plan.departure.time)
              : "No window found"}
          </strong>
          <span>
            {plan?.departure
              ? `${Math.round(plan.departure.pm25)} µg/m³ forecast`
              : "Try expanding your time range"}
          </span>
        </div>
      </div>
      <div className="plan-stack">
        <PlanRow
          icon={TrainFront}
          number="01"
          title="Getting around"
          body={plan?.travel ?? "Loading…"}
          detail={privateVehicle ? PRIVATE_VEHICLE_DETAIL : OTHER_TRAVEL_DETAIL}
        />
        <PlanRow
          icon={Activity}
          number="02"
          title="Movement & exercise"
          body={plan?.activity ?? "Loading…"}
          detail={plan?.sensitive ? SENSITIVE_DETAIL : GENERAL_ACTIVITY_DETAIL}
        />
        <PlanRow
          icon={Home}
          number="03"
          title="Inside your home"
          body={plan?.indoor ?? "Loading…"}
          detail={INDOOR_DETAIL}
        />
      </div>
      <ImpactCalculation profile={profile} plan={plan} />
    </>
  );
}
