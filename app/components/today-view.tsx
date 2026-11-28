import {
  Activity,
  ArrowRight,
  Home,
  Leaf,
  ShieldCheck,
  TrainFront,
} from "lucide-react";
import type { AirData, AirHour } from "@/lib/air";
import { INDIA_TIME_ZONE } from "@/lib/constants";
import type { DailyPlan } from "@/lib/plan";
import type { Profile } from "@/lib/profile";
import type { StationReading } from "@/lib/stations";
import { AirStatusCard } from "./air-status-card";
import { ActionCard } from "./cards";
import { ForecastChart } from "./forecast-chart";
import type { Tab } from "./navigation";

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: INDIA_TIME_ZONE,
});

function ImpactCard({
  profile,
  plan,
  onNavigate,
}: {
  profile: Profile;
  plan: DailyPlan | null;
  onNavigate: (tab: Tab) => void;
}) {
  const remote = profile.commute === "home";
  const roundTripKm = plan?.impact.dailyKm ?? profile.oneWayKm * 2;
  return (
    <section className="white-card impact-card">
      <div className="impact-icon">
        <Leaf size={22} aria-hidden="true" />
      </div>
      <span className="eyebrow">YOUR CHOICE, YOUR IMPACT</span>
      <h2>{remote ? "A commute-free day" : "Swap one car trip"}</h2>
      <p>
        {remote
          ? "No commute is selected, so we do not claim savings against a trip you have not planned. Estimated commute tailpipe emissions:"
          : `For your ${roundTripKm} km round trip, avoiding a petrol car could prevent approximately`}
      </p>
      <strong>{plan?.impact.label ?? "—"}</strong>
      <span className="impact-unit">in tailpipe emissions</span>
      <button
        type="button"
        className="text-link"
        onClick={() => onNavigate("plan")}
      >
        See calculation <ArrowRight size={16} aria-hidden="true" />
      </button>
    </section>
  );
}

/** Overview: current conditions, today's priority, actions and forecast. */
export function TodayView({
  profile,
  air,
  station,
  plan,
  forecast,
  loading,
  error,
  onRetry,
  onNavigate,
}: {
  profile: Profile;
  air: AirData | null;
  station: StationReading | null;
  plan: DailyPlan | null;
  forecast: AirHour[];
  loading: boolean;
  error: string;
  onRetry: () => void;
  onNavigate: (tab: Tab) => void;
}) {
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">YOUR DAILY AIR PLAN</span>
          <h1>Make today a little easier to breathe.</h1>
          <p>Clear, practical decisions for your family in {profile.city}.</p>
        </div>
        <span className="date-pill">{dateFormatter.format(new Date())}</span>
      </div>
      {error && (
        <div className="error-banner" role="alert">
          {error}
          <button type="button" onClick={onRetry}>
            Retry <ArrowRight size={14} aria-hidden="true" />
          </button>
        </div>
      )}
      <div className="hero-grid">
        <AirStatusCard air={air} station={station} loading={loading} />
        <section className="priority-card" aria-live="polite">
          <div className="priority-icon">
            <ShieldCheck size={23} aria-hidden="true" />
          </div>
          <span className="section-kicker">TODAY’S PRIORITY</span>
          <h2>{plan?.headline ?? "Your plan is loading"}</h2>
          <p>{plan?.travel ?? "Checking live conditions for your city."}</p>
          <button
            type="button"
            className="text-link"
            onClick={() => onNavigate("plan")}
          >
            See your full plan <ArrowRight size={17} aria-hidden="true" />
          </button>
          <div className="priority-rings" aria-hidden="true" />
        </section>
      </div>
      <div className="section-heading">
        <div>
          <span className="eyebrow">SMARTER MOVES</span>
          <h2>Three things to do today</h2>
        </div>
        <button
          type="button"
          className="subtle-link"
          onClick={() => onNavigate("plan")}
        >
          Explore your plan <ArrowRight size={16} aria-hidden="true" />
        </button>
      </div>
      <div className="action-grid">
        <ActionCard
          number="01"
          icon={TrainFront}
          title="Travel with less exposure"
          body={plan?.travel ?? "Loading your travel suggestion…"}
          tag="COMMUTE"
          onClick={() => onNavigate("plan")}
        />
        <ActionCard
          number="02"
          icon={Activity}
          title="Move at the right time"
          body={plan?.activity ?? "Loading your activity suggestion…"}
          tag="ACTIVITY"
          onClick={() => onNavigate("plan")}
        />
        <ActionCard
          number="03"
          icon={Home}
          title="Keep indoor air cleaner"
          body={plan?.indoor ?? "Loading your indoor suggestion…"}
          tag="AT HOME"
          onClick={() => onNavigate("home")}
        />
      </div>
      <div className="lower-grid">
        <section className="white-card chart-card">
          <div className="section-heading compact">
            <div>
              <span className="eyebrow">NEXT 12 HOURS</span>
              <h2>Find a better window</h2>
            </div>
            <span className="mini-legend">
              <i aria-hidden="true" /> PM₂.₅ forecast
            </span>
          </div>
          {forecast.length ? (
            <>
              <ForecastChart hours={forecast} />
              <p className="chart-caption">
                Model forecast, not a street-level measurement. Check again
                before going out.
              </p>
            </>
          ) : (
            <p className="muted">Forecast will appear when live data loads.</p>
          )}
        </section>
        <ImpactCard profile={profile} plan={plan} onNavigate={onNavigate} />
      </div>
    </>
  );
}
