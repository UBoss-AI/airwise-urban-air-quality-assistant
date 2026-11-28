"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { upcomingHours } from "@/lib/air";
import { FORECAST_CHART_HOURS } from "@/lib/constants";
import { buildPlan } from "@/lib/plan";
import type { Place } from "@/lib/places";
import { Footer, MobileNav, Sidebar, TopBar } from "./components/app-chrome";
import { AskView } from "./components/ask-view";
import { IndoorView } from "./components/indoor-view";
import { LocationDialog } from "./components/location-dialog";
import type { Tab } from "./components/navigation";
import { PlanView } from "./components/plan-view";
import { SettingsDialog } from "./components/settings-dialog";
import { TodayView } from "./components/today-view";
import { useAdviceChat } from "./hooks/use-advice-chat";
import { useAirData } from "./hooks/use-air-data";
import { useProfile } from "./hooks/use-profile";

type Dialog = "location" | "settings" | null;

/**
 * Application shell. It owns navigation and dialog state and connects the
 * data hooks (profile, air readings, AI chat) to the presentational views.
 */
export default function Dashboard() {
  const { profile, updateProfile, setLocation } = useProfile();
  const { air, station, loading, stationLoading, error, loadedAt, refresh } =
    useAirData(profile.latitude, profile.longitude);
  const chat = useAdviceChat({ profile, air, station });
  const [tab, setTab] = useState<Tab>("today");
  const [dialog, setDialog] = useState<Dialog>(null);
  const mainRef = useRef<HTMLElement>(null);
  const firstRender = useRef(true);

  // Move keyboard and screen-reader focus to the new view after navigation.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    mainRef.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, [tab]);

  const plan = useMemo(
    () => (air || station ? buildPlan(air, profile, station) : null),
    [air, profile, station],
  );
  const forecast = useMemo(
    () => upcomingHours(air?.hours ?? [], loadedAt, FORECAST_CHART_HOURS),
    [air, loadedAt],
  );

  const closeDialog = useCallback(() => setDialog(null), []);
  const openLocation = useCallback(() => setDialog("location"), []);
  const openSettings = useCallback(() => setDialog("settings"), []);
  const selectPlace = useCallback(
    (place: Pick<Place, "name" | "latitude" | "longitude">) => {
      setLocation(place.name, place.latitude, place.longitude);
      setDialog(null);
    },
    [setLocation],
  );
  const askFromAnywhere = useCallback(
    (question: string) => {
      setTab("ask");
      void chat.ask(question);
    },
    [chat],
  );

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to main content
      </a>
      <Sidebar tab={tab} onNavigate={setTab} onOpenSettings={openSettings} />
      <div className="main-column">
        <TopBar
          tab={tab}
          city={profile.city}
          onOpenLocation={openLocation}
          onOpenSettings={openSettings}
        />
        <main className="content" id="main-content" ref={mainRef} tabIndex={-1}>
          {tab === "today" && (
            <TodayView
              profile={profile}
              air={air}
              station={station}
              plan={plan}
              forecast={forecast}
              loading={loading || stationLoading}
              error={error}
              onRetry={refresh}
              onNavigate={setTab}
            />
          )}
          {tab === "plan" && (
            <PlanView
              profile={profile}
              air={air}
              station={station}
              plan={plan}
            />
          )}
          {tab === "home" && <IndoorView />}
          {tab === "ask" && (
            <AskView
              city={profile.city}
              messages={chat.messages}
              sending={chat.sending}
              canAsk={chat.canAsk}
              onAsk={askFromAnywhere}
            />
          )}
        </main>
        <Footer />
      </div>
      <MobileNav tab={tab} onNavigate={setTab} />
      {dialog === "location" && (
        <LocationDialog onSelect={selectPlace} onClose={closeDialog} />
      )}
      {dialog === "settings" && (
        <SettingsDialog
          profile={profile}
          onChange={updateProfile}
          onClose={closeDialog}
        />
      )}
    </div>
  );
}
