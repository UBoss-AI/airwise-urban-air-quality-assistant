"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  ArrowRight,
  Check,
  ChevronDown,
  CircleHelp,
  Cloud,
  Compass,
  ExternalLink,
  Home,
  Leaf,
  LocateFixed,
  MapPin,
  MessageCircle,
  Send,
  Settings2,
  ShieldCheck,
  Sparkles,
  TrainFront,
  Wind,
  X,
} from "lucide-react";
import {
  aqiLevel,
  aqiPosition,
  buildPlan,
  defaultProfile,
  formatHour,
  normalizeAirData,
  profileSchema,
  type AirData,
  type Profile,
} from "@/lib/air";
import { loadNearbyStation, type StationReading } from "@/lib/stations";

type Tab = "today" | "plan" | "home" | "ask";
type Place = {
  id: number;
  name: string;
  region: string;
  latitude: number;
  longitude: number;
};
type Message = { role: "user" | "assistant"; content: string };

const cities: Place[] = [
  {
    id: 1,
    name: "Delhi",
    region: "Delhi, India",
    latitude: 28.6139,
    longitude: 77.209,
  },
  {
    id: 2,
    name: "Gurugram",
    region: "Haryana, India",
    latitude: 28.4595,
    longitude: 77.0266,
  },
  {
    id: 3,
    name: "Noida",
    region: "Uttar Pradesh, India",
    latitude: 28.5355,
    longitude: 77.391,
  },
  {
    id: 4,
    name: "Mumbai",
    region: "Maharashtra, India",
    latitude: 19.076,
    longitude: 72.8777,
  },
  {
    id: 5,
    name: "Kolkata",
    region: "West Bengal, India",
    latitude: 22.5726,
    longitude: 88.3639,
  },
  {
    id: 6,
    name: "Lucknow",
    region: "Uttar Pradesh, India",
    latitude: 26.8467,
    longitude: 80.9462,
  },
];

const nav: { id: Tab; label: string; icon: typeof Home }[] = [
  { id: "today", label: "Today", icon: Home },
  { id: "plan", label: "My plan", icon: Compass },
  { id: "home", label: "Indoor air", icon: Wind },
  { id: "ask", label: "Ask Airwise", icon: MessageCircle },
];

async function loadAir(
  latitude: number,
  longitude: number,
  signal: AbortSignal,
): Promise<AirData> {
  const url = new URL("https://air-quality-api.open-meteo.com/v1/air-quality");
  url.search = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: "us_aqi,pm2_5",
    hourly: "us_aqi,pm2_5",
    forecast_days: "2",
    timezone: "Asia/Kolkata",
  }).toString();
  try {
    const response = await fetch(url, { signal });
    if (response.ok) return normalizeAirData(await response.json());
  } catch (error) {
    if (signal.aborted) throw error;
  }
  const response = await fetch(`/api/air?lat=${latitude}&lon=${longitude}`, {
    signal,
  });
  if (!response.ok)
    throw new Error("Live air data is unavailable. Try again shortly.");
  return (await response.json()) as AirData;
}

export default function Dashboard() {
  const [profile, setProfile] = useState<Profile>(defaultProfile);
  const [air, setAir] = useState<AirData | null>(null);
  const [station, setStation] = useState<StationReading | null>(null);
  const [stationLoading, setStationLoading] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>("today");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [locationOpen, setLocationOpen] = useState(false);
  const [locationQuery, setLocationQuery] = useState("");
  const [places, setPlaces] = useState<Place[]>(cities);
  const [question, setQuestion] = useState("");
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const latitude = profile.latitude;
  const longitude = profile.longitude;

  useEffect(() => {
    try {
      const stored = localStorage.getItem("airwise-profile");
      if (stored) {
        const parsed = profileSchema.safeParse({
          ...defaultProfile,
          ...JSON.parse(stored),
        });
        if (parsed.success) setProfile(parsed.data);
      }
    } catch {
      /* Local preferences are optional. */
    }
  }, []);

  useEffect(() => {
    localStorage.setItem("airwise-profile", JSON.stringify(profile));
  }, [profile]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    loadAir(latitude, longitude, controller.signal)
      .then((data) => setAir(data))
      .catch((cause) => {
        if (cause.name !== "AbortError") {
          setAir(null);
          setError(cause.message || "Air data is unavailable.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [latitude, longitude]);

  useEffect(() => {
    const controller = new AbortController();
    setStation(null);
    setStationLoading(true);
    loadNearbyStation(latitude, longitude, controller.signal)
      .then((reading) => {
        if (!controller.signal.aborted) setStation(reading);
      })
      .catch(() => {
        if (!controller.signal.aborted) setStation(null);
      })
      .finally(() => {
        if (!controller.signal.aborted) setStationLoading(false);
      });
    return () => controller.abort();
  }, [latitude, longitude]);

  useEffect(() => {
    if (!locationQuery.trim()) {
      setPlaces(cities);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      fetch("/api/places?name=" + encodeURIComponent(locationQuery), {
        signal: controller.signal,
      })
        .then((response) => response.json())
        .then((data) => setPlaces((data as { places?: Place[] }).places ?? []))
        .catch(() => setPlaces([]));
    }, 280);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [locationQuery]);

  const plan = useMemo(
    () => (air ? buildPlan(air, profile, station) : null),
    [air, profile, station],
  );
  const level = air ? aqiLevel(air.aqi) : null;
  const forecast =
    air?.hours
      .filter((hour) => new Date(hour.time).getTime() >= Date.now())
      .slice(0, 12) ?? [];
  const chartMax = Math.max(...forecast.map((hour) => hour.pm25), 1);

  function updateProfile<K extends keyof Profile>(key: K, value: Profile[K]) {
    setProfile((current) => ({ ...current, [key]: value }));
  }
  function choosePlace(place: Place) {
    setProfile((current) => ({
      ...current,
      city: place.name,
      latitude: place.latitude,
      longitude: place.longitude,
    }));
    setLocationOpen(false);
    setLocationQuery("");
  }
  function useLocation() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setProfile((current) => ({
          ...current,
          city: "My location",
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        }));
        setLocationOpen(false);
      },
      () =>
        setError("Location access was denied. Search for your city instead."),
      { timeout: 8000 },
    );
  }
  async function ask(text = question) {
    const clean = text.trim();
    if (!air || clean.length < 3 || sending) return;
    setTab("ask");
    setQuestion("");
    setSending(true);
    setMessages((current) => [...current, { role: "user", content: clean }]);
    try {
      const response = await fetch("/api/advice", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: clean,
          profile,
          air: { aqi: air.aqi, pm25: air.pm25, observedAt: air.observedAt },
          station,
        }),
      });
      const data = (await response.json()) as {
        answer?: string;
        error?: string;
      };
      if (!response.ok) throw new Error(data.error);
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          content: data.answer ?? "No answer was returned.",
        },
      ]);
    } catch (cause) {
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          content:
            cause instanceof Error
              ? cause.message
              : "AI advice is unavailable right now.",
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">
            <Wind size={21} strokeWidth={2.2} />
          </div>
          <div>
            <strong>airwise</strong>
            <span>Clearer days, together.</span>
          </div>
        </div>
        <div className="nav-label">YOUR SPACE</div>
        <nav aria-label="Main navigation">
          {nav.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              className={"nav-item " + (tab === id ? "active" : "")}
              onClick={() => setTab(id)}
            >
              <Icon size={18} />
              <span>{label}</span>
              {id === "ask" && <Sparkles size={13} className="nav-sparkle" />}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-note">
            <div className="note-icon">
              <ShieldCheck size={17} />
            </div>
            <strong>Small changes add up.</strong>
            <p>Your plan follows your location and daily life.</p>
          </div>
          <button
            className="sidebar-settings"
            onClick={() => setSettingsOpen(true)}
          >
            <Settings2 size={17} /> Your preferences <ChevronDown size={15} />
          </button>
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <div className="mobile-brand">
            <div className="brand-mark">
              <Wind size={18} />
            </div>
            <strong>airwise</strong>
          </div>
          <span className="breadcrumb">
            {tab === "today"
              ? "Overview"
              : nav.find((item) => item.id === tab)?.label}
          </span>
          <div className="top-actions">
            <button
              className="location-button"
              onClick={() => setLocationOpen(true)}
            >
              <MapPin size={16} />
              <span>{profile.city}</span>
              <ChevronDown size={14} />
            </button>
            <button
              className="icon-button"
              aria-label="Open preferences"
              onClick={() => setSettingsOpen(true)}
            >
              <Settings2 size={18} />
            </button>
          </div>
        </header>
        <main className="content">
          {tab === "today" && (
            <>
              <div className="page-heading">
                <div>
                  <span className="eyebrow">YOUR DAILY AIR PLAN</span>
                  <h1>Make today a little easier to breathe.</h1>
                  <p>
                    Clear, practical decisions for your family in {profile.city}
                    .
                  </p>
                </div>
                <span className="date-pill">
                  {new Intl.DateTimeFormat("en-IN", {
                    weekday: "short",
                    day: "numeric",
                    month: "short",
                    timeZone: "Asia/Kolkata",
                  }).format(new Date())}
                </span>
              </div>
              {error && (
                <div className="error-banner" role="alert">
                  {error}
                  <button onClick={() => window.location.reload()}>
                    Retry <ArrowRight size={14} />
                  </button>
                </div>
              )}
              <div className="hero-grid">
                <section className="aqi-card">
                  <div className="section-top">
                    <span className="section-kicker">
                      <span className="live-dot" />{" "}
                      {station ? "NEARBY STATION" : "MODEL FORECAST"}
                    </span>
                    <Cloud size={22} />
                  </div>
                  {station ? (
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
                        {station.distanceKm.toFixed(1)} km from your selected
                        location · Updated {formatHour(station.updatedAt)} IST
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
                  ) : loading || stationLoading ? (
                    <div className="loading-block">
                      Checking air conditions…
                    </div>
                  ) : air && level ? (
                    <>
                      <div className="aqi-reading">
                        <strong>{Math.round(air.aqi)}</strong>
                        <div>
                          <span>US AQI · forecast</span>
                          <b>{level.label}</b>
                        </div>
                      </div>
                      <div className="aqi-track">
                        <span style={{ left: aqiPosition(air.aqi) + "%" }} />
                      </div>
                      <div className="aqi-scale">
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
                  ) : (
                    <div className="loading-block">
                      Air data could not be loaded.
                    </div>
                  )}
                </section>
                <section className="priority-card">
                  <div className="priority-icon">
                    <ShieldCheck size={23} />
                  </div>
                  <span className="section-kicker">TODAY’S PRIORITY</span>
                  <h2>{plan?.headline ?? "Your plan is loading"}</h2>
                  <p>
                    {plan?.travel ?? "Checking live conditions for your city."}
                  </p>
                  <button className="text-link" onClick={() => setTab("plan")}>
                    See your full plan <ArrowRight size={17} />
                  </button>
                  <div className="priority-rings" />
                </section>
              </div>
              <div className="section-heading">
                <div>
                  <span className="eyebrow">SMARTER MOVES</span>
                  <h2>Three things to do today</h2>
                </div>
                <button className="subtle-link" onClick={() => setTab("plan")}>
                  Explore your plan <ArrowRight size={16} />
                </button>
              </div>
              <div className="action-grid">
                <ActionCard
                  number="01"
                  icon={TrainFront}
                  title="Travel with less exposure"
                  body={plan?.travel ?? "Loading your travel suggestion…"}
                  tag="COMMUTE"
                  onClick={() => setTab("plan")}
                />
                <ActionCard
                  number="02"
                  icon={Activity}
                  title="Move at the right time"
                  body={plan?.activity ?? "Loading your activity suggestion…"}
                  tag="ACTIVITY"
                  onClick={() => setTab("plan")}
                />
                <ActionCard
                  number="03"
                  icon={Home}
                  title="Keep indoor air cleaner"
                  body={plan?.indoor ?? "Loading your indoor suggestion…"}
                  tag="AT HOME"
                  onClick={() => setTab("home")}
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
                      <i /> PM₂.₅ forecast
                    </span>
                  </div>
                  {forecast.length ? (
                    <>
                      <div
                        className="bar-chart"
                        aria-label="Hourly PM2.5 forecast"
                      >
                        {forecast.map((hour) => (
                          <div
                            className="bar-column"
                            key={hour.time}
                            title={
                              formatHour(hour.time) +
                              ": " +
                              Math.round(hour.pm25) +
                              " µg/m³"
                            }
                          >
                            <div className="bar-track">
                              <div
                                className="bar"
                                style={{
                                  height:
                                    Math.max(8, (hour.pm25 / chartMax) * 100) +
                                    "%",
                                }}
                              />
                            </div>
                            <span>
                              {formatHour(hour.time).replace(" ", "")}
                            </span>
                          </div>
                        ))}
                      </div>
                      <p className="chart-caption">
                        Model forecast, not a street-level measurement. Check
                        again before going out.
                      </p>
                    </>
                  ) : (
                    <p className="muted">
                      Forecast will appear when live data loads.
                    </p>
                  )}
                </section>
                <section className="white-card impact-card">
                  <div className="impact-icon">
                    <Leaf size={22} />
                  </div>
                  <span className="eyebrow">YOUR CHOICE, YOUR IMPACT</span>
                  <h2>
                    {profile.commute === "home"
                      ? "A commute-free day"
                      : "Swap one car trip"}
                  </h2>
                  <p>
                    {profile.commute === "home"
                      ? "No commute is selected, so we do not claim savings against a trip you have not planned. Estimated commute tailpipe emissions:"
                      : `For your ${plan?.impact.dailyKm ?? profile.oneWayKm * 2} km round trip, avoiding a petrol car could prevent approximately`}
                  </p>
                  <strong>{plan?.impact.label ?? "—"}</strong>
                  <span className="impact-unit">in tailpipe emissions</span>
                  <button className="text-link" onClick={() => setTab("plan")}>
                    See calculation <ArrowRight size={16} />
                  </button>
                </section>
              </div>
            </>
          )}

          {tab === "plan" && (
            <>
              <PageTitle
                eyebrow="MADE FOR YOUR DAY"
                title="Your personal clean-air plan"
                description="Practical choices shaped by your household, travel and live conditions."
              />
              <div className="plan-summary">
                <div>
                  <span className="eyebrow">CURRENT CONDITIONS</span>
                  <strong>
                    {station
                      ? `${Math.round(station.pm25)} µg/m³ PM₂.₅`
                      : air
                        ? Math.round(air.aqi) + " US AQI forecast"
                        : "Checking…"}
                  </strong>
                  <span>
                    {station
                      ? `${station.station} · ${station.distanceKm.toFixed(1)} km away`
                      : (level?.label ?? "Live outlook")}
                  </span>
                </div>
                <div>
                  <span className="eyebrow">YOUR TRAVEL WINDOW</span>
                  <strong>
                    {profile.departStart}:00 – {profile.departEnd}:00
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
                      ? Math.round(plan.departure.pm25) + " µg/m³ forecast"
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
                  detail={
                    profile.commute === "car" ||
                    profile.commute === "two-wheeler"
                      ? "If practical, choose metro, bus, shared travel or an electric vehicle. Trip emissions depend on energy source, mode and occupancy."
                      : "Batch errands where possible. Metro, bus, cycling and electric mobility can reduce private petrol trips. No route is pollution free."
                  }
                />
                <PlanRow
                  icon={Activity}
                  number="02"
                  title="Movement & exercise"
                  body={plan?.activity ?? "Loading…"}
                  detail={
                    plan?.sensitive
                      ? "Your household includes people who may be more sensitive. Keep children and older adults away from strenuous outdoor activity when the air is poor."
                      : "Shorter sessions and quieter routes can reduce time spent near traffic."
                  }
                />
                <PlanRow
                  icon={Home}
                  number="03"
                  title="Inside your home"
                  body={plan?.indoor ?? "Loading…"}
                  detail="Avoid incense, candles and indoor smoking. Use extraction while cooking and a HEPA purifier if one is available and sized for the room."
                />
              </div>
              <div className="white-card calculation">
                <div>
                  <span className="eyebrow">IMPACT, EXPLAINED</span>
                  <h2>What changes when you skip a car trip?</h2>
                  <p>
                    Estimated petrol car tailpipe CO₂ for your round trip. This
                    is a scenario, not a measured saving.
                  </p>
                </div>
                <div className="calculation-value">
                  <strong>{plan?.impact.label ?? "—"}</strong>
                  <span>
                    {plan?.impact.weeklyKg.toFixed(1) ?? "—"} kg over 5 commute
                    days
                  </span>
                </div>
                <div className="formula">
                  {profile.oneWayKm} km one way × 2 ÷ assumed 15 km/L × 2.35 kg
                  CO₂/L petrol
                </div>
                <p className="small-note">
                  This counts tailpipe CO₂ only. It excludes vehicle production,
                  electricity generation, transit emissions and changes in
                  personal exposure. The 2.35 kg/L factor is derived from the US
                  EPA gasoline emissions factor.
                </p>
              </div>
            </>
          )}

          {tab === "home" && (
            <>
              <PageTitle
                eyebrow="A HEALTHIER SPACE"
                title="Cleaner air starts at home"
                description="Simple, evidence-based steps before expensive purchases."
              />
              <div className="indoor-hero">
                <div>
                  <span className="eyebrow">START HERE</span>
                  <h2>Control the source first.</h2>
                  <p>
                    Cooking smoke, incense, candles and tobacco add pollution
                    indoors. Reducing those sources often matters more than
                    adding a gadget.
                  </p>
                </div>
                <div className="indoor-illustration">
                  <Home size={86} strokeWidth={1.2} />
                  <Wind size={28} />
                </div>
              </div>
              <div className="indoor-grid">
                <IndoorCard
                  number="01"
                  title="Stop indoor smoke"
                  body="Avoid smoking, incense and candles indoors. Use a kitchen exhaust that vents outdoors when cooking."
                />
                <IndoorCard
                  number="02"
                  title="Filter what you can"
                  body="A properly sized HEPA air cleaner can reduce indoor particles. Keep doors and windows closed during high outdoor pollution and replace filters as directed."
                />
                <IndoorCard
                  number="03"
                  title="Ventilate thoughtfully"
                  body="Open windows for a short period when outdoor air improves, if local conditions permit. Use the hourly outlook as a guide, not a guarantee."
                />
                <IndoorCard
                  number="04"
                  title="Try a low-cost box fan filter"
                  body="A well-built box fan with a suitable MERV-13 filter can help remove particles. Follow fan electrical safety guidance and keep it away from children."
                />
              </div>
              <div className="plant-note">
                <Leaf size={24} />
                <div>
                  <strong>What about air-purifying plants?</strong>
                  <p>
                    Spider plant, areca palm and snake plant are popular indoor
                    choices. They do not replace ventilation or particle
                    filtration; choose them for enjoyment, not as a smog remedy.
                    Check pet safety before bringing a plant home.
                  </p>
                </div>
              </div>
              <div className="source-line">
                Guidance:{" "}
                <a
                  href="https://www.epa.gov/indoor-air-quality-iaq/improving-indoor-air-quality"
                  target="_blank"
                  rel="noreferrer"
                >
                  US EPA indoor air quality <ExternalLink size={13} />
                </a>{" "}
                ·{" "}
                <a
                  href="https://www.epa.gov/air-research/research-diy-air-cleaners-reduce-wildfire-smoke-indoors"
                  target="_blank"
                  rel="noreferrer"
                >
                  DIY air cleaners <ExternalLink size={13} />
                </a>
              </div>
            </>
          )}

          {tab === "ask" && (
            <>
              <PageTitle
                eyebrow="AIRWISE AI"
                title="Ask what matters to you"
                description="Personal guidance grounded in your location, household and current outlook."
              />
              <div className="chat-card">
                <div className="chat-top">
                  <div className="assistant-avatar">
                    <Sparkles size={20} />
                  </div>
                  <div>
                    <strong>Airwise assistant</strong>
                    <span>Context-aware advice for {profile.city}</span>
                  </div>
                  <span className="ai-badge">GEMINI AI</span>
                </div>
                <div className="chat-thread" aria-live="polite">
                  {messages.length === 0 && (
                    <div className="chat-welcome">
                      <div className="assistant-avatar large">
                        <Sparkles size={27} />
                      </div>
                      <h2>Hi, how can I help today?</h2>
                      <p>
                        Ask about a school run, your commute, exercise, or
                        improving the air at home.
                      </p>
                      <div className="prompt-list">
                        {[
                          "Is it okay for my child to play outside?",
                          "How can I make my commute cleaner?",
                          "What should I do about indoor smoke?",
                        ].map((prompt) => (
                          <button key={prompt} onClick={() => ask(prompt)}>
                            {prompt}
                            <ArrowRight size={15} />
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  {messages.map((message, index) => (
                    <div key={index} className={"message " + message.role}>
                      {message.role === "assistant" && (
                        <div className="assistant-avatar">
                          <Sparkles size={16} />
                        </div>
                      )}
                      <p>{message.content}</p>
                    </div>
                  ))}
                  {sending && (
                    <div className="message assistant">
                      <div className="assistant-avatar">
                        <Sparkles size={16} />
                      </div>
                      <p>Thinking through your situation…</p>
                    </div>
                  )}
                </div>
                <form
                  className="chat-input"
                  onSubmit={(event) => {
                    event.preventDefault();
                    ask();
                  }}
                >
                  <input
                    aria-label="Ask Airwise a question"
                    value={question}
                    onChange={(event) => setQuestion(event.target.value)}
                    placeholder="Ask about your day and the air…"
                    maxLength={500}
                  />
                  <button
                    aria-label="Send question"
                    disabled={!air || sending || question.trim().length < 3}
                  >
                    <Send size={18} />
                  </button>
                </form>
              </div>
              <p className="chat-disclaimer">
                <CircleHelp size={15} /> AI guidance is general information, not
                medical advice. Seek a clinician for symptoms or urgent
                concerns.
              </p>
            </>
          )}
        </main>
        <footer className="footer">
          <span>Airwise · Made for clearer decisions</span>
          <span>
            Air data:{" "}
            <a
              href="https://snapdata.dev/docs/datasets/aqi/"
              target="_blank"
              rel="noreferrer"
            >
              CPCB via data.gov.in / Snapdata
            </a>{" "}
            · station PM₂.₅ ·{" "}
            <a
              href="https://open-meteo.com/en/docs/air-quality-api"
              target="_blank"
              rel="noreferrer"
            >
              Open-Meteo / CAMS
            </a>{" "}
            · modelled US AQI forecast
          </span>
        </footer>
      </div>

      <nav className="mobile-nav" aria-label="Mobile navigation">
        {nav.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            className={tab === id ? "active" : ""}
            onClick={() => setTab(id)}
          >
            <Icon size={19} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {locationOpen && (
        <div className="overlay" onMouseDown={() => setLocationOpen(false)}>
          <div
            className="modal location-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Choose a location"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="modal-head">
              <div>
                <span className="eyebrow">YOUR LOCATION</span>
                <h2>Where are you today?</h2>
              </div>
              <button
                className="icon-button"
                onClick={() => setLocationOpen(false)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            <div className="search-field">
              <MapPin size={17} />
              <input
                autoFocus
                placeholder="Search city or neighbourhood"
                value={locationQuery}
                onChange={(event) => setLocationQuery(event.target.value)}
              />
            </div>
            <button className="detect-button" onClick={useLocation}>
              <LocateFixed size={17} /> Use my current location
            </button>
            <div className="place-list">
              {places.map((place) => (
                <button key={place.id} onClick={() => choosePlace(place)}>
                  <MapPin size={16} />
                  <span>
                    <strong>{place.name}</strong>
                    <small>{place.region}</small>
                  </span>
                  <ArrowRight size={15} />
                </button>
              ))}
              {places.length === 0 && <p>No matching locations found.</p>}
            </div>
          </div>
        </div>
      )}

      {settingsOpen && (
        <div className="overlay" onMouseDown={() => setSettingsOpen(false)}>
          <div
            className="modal settings-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Your preferences"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="modal-head">
              <div>
                <span className="eyebrow">MAKE IT YOURS</span>
                <h2>Your everyday details</h2>
                <p>Your choices stay in this browser.</p>
              </div>
              <button
                className="icon-button"
                onClick={() => setSettingsOpen(false)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>
            <div className="settings-form">
              <label>
                Who is in your household?
                <select
                  value={profile.household}
                  onChange={(event) =>
                    updateProfile(
                      "household",
                      event.target.value as Profile["household"],
                    )
                  }
                >
                  <option value="adults">Adults</option>
                  <option value="children">Children at home</option>
                  <option value="older-adults">Older adults</option>
                  <option value="mixed">Mixed family</option>
                </select>
              </label>
              <label>
                Usual commute
                <select
                  value={profile.commute}
                  onChange={(event) =>
                    updateProfile(
                      "commute",
                      event.target.value as Profile["commute"],
                    )
                  }
                >
                  <option value="car">Petrol car</option>
                  <option value="two-wheeler">Two-wheeler</option>
                  <option value="transit">Metro or bus</option>
                  <option value="walk">Walk or cycle</option>
                  <option value="home">Work from home</option>
                </select>
              </label>
              <label>
                One-way commute distance (km)
                <input
                  type="number"
                  min="0"
                  max="150"
                  value={profile.oneWayKm}
                  onChange={(event) =>
                    updateProfile(
                      "oneWayKm",
                      Math.min(150, Math.max(0, Number(event.target.value))),
                    )
                  }
                />
              </label>
              <div className="field-pair">
                <label>
                  Leave from
                  <select
                    value={profile.departStart}
                    onChange={(event) =>
                      updateProfile("departStart", Number(event.target.value))
                    }
                  >
                    {Array.from({ length: 24 }, (_, hour) => (
                      <option key={hour} value={hour}>
                        {hour.toString().padStart(2, "0")}:00
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Until
                  <select
                    value={profile.departEnd}
                    onChange={(event) =>
                      updateProfile("departEnd", Number(event.target.value))
                    }
                  >
                    {Array.from({ length: 24 }, (_, hour) => (
                      <option key={hour} value={hour}>
                        {hour.toString().padStart(2, "0")}:00
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label>
                Outdoor activity
                <select
                  value={profile.activity}
                  onChange={(event) =>
                    updateProfile(
                      "activity",
                      event.target.value as Profile["activity"],
                    )
                  }
                >
                  <option value="none">None planned</option>
                  <option value="walk">Walking</option>
                  <option value="run">Running</option>
                  <option value="cycle">Cycling</option>
                </select>
              </label>
            </div>
            <button
              className="primary-button"
              onClick={() => setSettingsOpen(false)}
            >
              Save my plan <Check size={17} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function PageTitle({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div className="page-heading">
      <div>
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
    </div>
  );
}
function ActionCard({
  number,
  icon: Icon,
  title,
  body,
  tag,
  onClick,
}: {
  number: string;
  icon: typeof Home;
  title: string;
  body: string;
  tag: string;
  onClick: () => void;
}) {
  return (
    <button className="action-card" onClick={onClick}>
      <div className="action-card-top">
        <span>
          {number} / {tag}
        </span>
        <Icon size={20} />
      </div>
      <h3>{title}</h3>
      <p>{body}</p>
      <span className="card-arrow">
        <ArrowRight size={17} />
      </span>
    </button>
  );
}
function PlanRow({
  icon: Icon,
  number,
  title,
  body,
  detail,
}: {
  icon: typeof Home;
  number: string;
  title: string;
  body: string;
  detail: string;
}) {
  return (
    <div className="plan-row">
      <div className="plan-row-icon">
        <Icon size={21} />
      </div>
      <div>
        <span className="eyebrow">STEP {number}</span>
        <h3>{title}</h3>
        <p>{body}</p>
        <small>{detail}</small>
      </div>
    </div>
  );
}
function IndoorCard({
  number,
  title,
  body,
}: {
  number: string;
  title: string;
  body: string;
}) {
  return (
    <div className="indoor-card">
      <span>{number}</span>
      <h3>{title}</h3>
      <p>{body}</p>
    </div>
  );
}
