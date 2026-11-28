// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, test, vi } from "vitest";
import { AirStatusCard } from "../../app/components/air-status-card";
import { AskView } from "../../app/components/ask-view";
import {
  ForecastChart,
  describeForecast,
} from "../../app/components/forecast-chart";
import { LocationDialog } from "../../app/components/location-dialog";
import { tabTitle } from "../../app/components/navigation";
import { PlanView } from "../../app/components/plan-view";
import {
  SettingsDialog,
  clampDistance,
} from "../../app/components/settings-dialog";
import { buildPlan } from "../../lib/plan";
import { defaultProfile } from "../../lib/profile";
import { mockNetwork } from "./fixtures";

const hours = [
  { time: "2026-11-28T09:00+05:30", aqi: 180, pm25: 92.4 },
  { time: "2026-11-28T10:00+05:30", aqi: 160, pm25: 61.2 },
  { time: "2026-11-28T11:00+05:30", aqi: 170, pm25: 75 },
];
const air = {
  aqi: 180,
  pm25: 79,
  observedAt: "2026-11-28T09:00+05:30",
  hours,
  source: "test",
};
const station = {
  station: "ITO, Delhi - CPCB",
  city: "Delhi",
  pm25: 187.4,
  updatedAt: "2026-11-28T08:00:00+05:30",
  distanceKm: 3.46,
};

afterEach(() => vi.unstubAllGlobals());

describe("ForecastChart", () => {
  test("summarises the range for assistive technology", () => {
    expect(describeForecast(hours)).toBe(
      "Hourly PM2.5 forecast for the next 3 hours. Lowest 61 µg/m³ at 10 am, highest 92 µg/m³ at 9 am.",
    );
    expect(describeForecast([])).toBe("No forecast available.");
  });

  test("offers the exact values as a table, not only as bars", () => {
    render(<ForecastChart hours={hours} />);
    expect(screen.getByRole("img")).toHaveAccessibleName(/Lowest 61 µg\/m³/);
    const rows = within(screen.getByRole("table")).getAllByRole("row");
    expect(rows).toHaveLength(4);
    expect(rows[2]).toHaveTextContent("10 am");
    expect(rows[2]).toHaveTextContent("61");
  });
});

describe("AirStatusCard", () => {
  test("prefers a measured station reading and labels its source", () => {
    render(<AirStatusCard air={air} station={station} loading={false} />);
    expect(screen.getByText("NEARBY STATION")).toBeInTheDocument();
    expect(screen.getByText("187")).toBeInTheDocument();
    expect(
      screen.getByText(/3\.5 km from your selected location/),
    ).toBeInTheDocument();
    expect(screen.getByText("Model forecast: 180 US AQI")).toBeInTheDocument();
  });

  test("labels the modelled forecast with a text category, not colour alone", () => {
    render(<AirStatusCard air={air} station={null} loading={false} />);
    expect(screen.getByText("MODEL FORECAST")).toBeInTheDocument();
    expect(
      screen.getByText("Unhealthy", { selector: "b" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/No recent station reading within 30 km/),
    ).toBeInTheDocument();
  });

  test("announces loading and failure states", () => {
    const { rerender } = render(
      <AirStatusCard air={null} station={null} loading />,
    );
    expect(screen.getByRole("status")).toHaveTextContent(
      "Checking air conditions",
    );
    rerender(<AirStatusCard air={null} station={null} loading={false} />);
    expect(screen.getByRole("status")).toHaveTextContent("could not be loaded");
  });
});

describe("PlanView", () => {
  test("shows the calculation with the visitor's own distance", () => {
    const profile = { ...defaultProfile, oneWayKm: 15 };
    render(
      <PlanView
        profile={profile}
        air={air}
        station={null}
        plan={buildPlan(air, profile)}
      />,
    );
    expect(screen.getByText("4.7 kg CO₂/day")).toBeInTheDocument();
    expect(
      screen.getByText(/23\.5 kg over 5 commute days/),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /15 km one way × 2 ÷ assumed 15 km\/L × 2\.35 kg CO₂\/L petrol/,
      ),
    ).toBeInTheDocument();
  });

  test("explains when no departure option exists instead of inventing one", () => {
    render(
      <PlanView
        profile={defaultProfile}
        air={null}
        station={station}
        plan={buildPlan(null, defaultProfile, station)}
      />,
    );
    expect(screen.getByText("No window found")).toBeInTheDocument();
    expect(screen.getByText("187 µg/m³ PM₂.₅")).toBeInTheDocument();
  });

  test("tailors exercise guidance to the household", () => {
    const adults = { ...defaultProfile, household: "adults" as const };
    const { rerender } = render(
      <PlanView
        profile={adults}
        air={air}
        station={null}
        plan={buildPlan(air, adults)}
      />,
    );
    expect(screen.queryByText(/may be more sensitive/)).not.toBeInTheDocument();
    rerender(
      <PlanView
        profile={defaultProfile}
        air={air}
        station={null}
        plan={buildPlan(air, defaultProfile)}
      />,
    );
    expect(screen.getByText(/may be more sensitive/)).toBeInTheDocument();
  });
});

describe("AskView", () => {
  const baseProps = {
    city: "Delhi",
    messages: [],
    sending: false,
    canAsk: true,
  };

  test("submits a typed question and clears the field", async () => {
    const user = userEvent.setup();
    const onAsk = vi.fn();
    render(<AskView {...baseProps} onAsk={onAsk} />);
    const input = screen.getByLabelText("Ask Airwise a question");
    await user.type(input, "Should we walk to school?{Enter}");
    expect(onAsk).toHaveBeenCalledWith("Should we walk to school?");
    expect(input).toHaveValue("");
  });

  test("keeps Send disabled for a too-short question", async () => {
    const user = userEvent.setup();
    const onAsk = vi.fn();
    render(<AskView {...baseProps} onAsk={onAsk} />);
    const send = screen.getByRole("button", { name: "Send question" });
    expect(send).toBeDisabled();
    await user.type(
      screen.getByLabelText("Ask Airwise a question"),
      "Hi{Enter}",
    );
    expect(onAsk).not.toHaveBeenCalled();
  });

  test("disables asking until air data is available", () => {
    render(<AskView {...baseProps} canAsk={false} onAsk={vi.fn()} />);
    for (const button of screen.getAllByRole("button"))
      expect(button).toBeDisabled();
  });

  test("renders the conversation as a live log with speaker labels", () => {
    render(
      <AskView
        {...baseProps}
        sending
        messages={[
          { id: 0, role: "user", content: "Is it smoggy?" },
          { id: 1, role: "assistant", content: "Yes, limit exposure." },
        ]}
        onAsk={vi.fn()}
      />,
    );
    const log = screen.getByRole("log");
    expect(log).toHaveAttribute("aria-live", "polite");
    expect(log).toHaveAttribute("aria-busy", "true");
    expect(log).toHaveTextContent("You: Is it smoggy?");
    expect(log).toHaveTextContent("Airwise: Yes, limit exposure.");
    expect(log).toHaveTextContent("Thinking through your situation");
  });
});

describe("SettingsDialog", () => {
  test("clamps distance to the range the profile accepts", () => {
    expect(clampDistance(-4)).toBe(0);
    expect(clampDistance(42)).toBe(42);
    expect(clampDistance(9999)).toBe(150);
    expect(clampDistance(Number.NaN)).toBe(0);
  });

  test("every control has a label and reports typed changes", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <SettingsDialog
        profile={defaultProfile}
        onChange={onChange}
        onClose={vi.fn()}
      />,
    );
    await user.selectOptions(
      screen.getByLabelText("Who is in your household?"),
      "children",
    );
    await user.selectOptions(screen.getByLabelText("Usual commute"), "transit");
    await user.selectOptions(screen.getByLabelText("Leave from"), "7");
    await user.selectOptions(screen.getByLabelText("Until"), "11");
    await user.selectOptions(
      screen.getByLabelText("Outdoor activity"),
      "cycle",
    );
    expect(onChange.mock.calls).toEqual([
      ["household", "children"],
      ["commute", "transit"],
      ["departStart", 7],
      ["departEnd", 11],
      ["activity", "cycle"],
    ]);
    expect(screen.getByLabelText("One-way commute distance (km)")).toHaveValue(
      8,
    );
  });
});

describe("LocationDialog", () => {
  test("searches after typing and selects a result", async () => {
    const user = userEvent.setup();
    const fetchMock = mockNetwork();
    const onSelect = vi.fn();
    render(<LocationDialog onSelect={onSelect} onClose={vi.fn()} />);
    expect(screen.getByRole("button", { name: /Delhi/ })).toBeInTheDocument();
    await user.type(
      screen.getByLabelText("Search city or neighbourhood"),
      "Pun",
    );
    await user.click(await screen.findByRole("button", { name: /Pune/ }));
    expect(onSelect).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Pune", latitude: 18.52 }),
    );
    expect(String(fetchMock.mock.calls.at(-1)?.[0])).toBe(
      "/api/places?name=Pun",
    );
  });

  test("explains when nothing matches or the search fails", async () => {
    const user = userEvent.setup();
    mockNetwork({ places: () => Promise.reject(new Error("offline")) });
    render(<LocationDialog onSelect={vi.fn()} onClose={vi.fn()} />);
    await user.type(
      screen.getByLabelText("Search city or neighbourhood"),
      "Zzz",
    );
    expect(
      await screen.findByText("No matching locations found."),
    ).toBeInTheDocument();
  });

  test("uses device location only after the button is pressed", async () => {
    const user = userEvent.setup();
    const getCurrentPosition = vi.fn((success: PositionCallback) =>
      success({
        coords: { latitude: 12.97, longitude: 77.59 },
      } as GeolocationPosition),
    );
    vi.stubGlobal("navigator", {
      ...navigator,
      geolocation: { getCurrentPosition },
    });
    const onSelect = vi.fn();
    render(<LocationDialog onSelect={onSelect} onClose={vi.fn()} />);
    expect(getCurrentPosition).not.toHaveBeenCalled();
    await user.click(
      screen.getByRole("button", { name: /Use my current location/ }),
    );
    expect(onSelect).toHaveBeenCalledWith({
      name: "My location",
      latitude: 12.97,
      longitude: 77.59,
    });
  });

  test("announces a denied or unsupported location request", async () => {
    const user = userEvent.setup();
    const getCurrentPosition = vi.fn(
      (_success: PositionCallback, failure?: PositionErrorCallback | null) =>
        failure?.({} as GeolocationPositionError),
    );
    vi.stubGlobal("navigator", {
      ...navigator,
      geolocation: { getCurrentPosition },
    });
    const { unmount } = render(
      <LocationDialog onSelect={vi.fn()} onClose={vi.fn()} />,
    );
    await user.click(
      screen.getByRole("button", { name: /Use my current location/ }),
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      /denied or unavailable/,
    );
    unmount();
    vi.stubGlobal("navigator", { ...navigator, geolocation: undefined });
    render(<LocationDialog onSelect={vi.fn()} onClose={vi.fn()} />);
    await user.click(
      screen.getByRole("button", { name: /Use my current location/ }),
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      /cannot share a location/,
    );
  });
});

describe("navigation", () => {
  test("names the active view in the top bar", () => {
    expect(tabTitle("today")).toBe("Overview");
    expect(tabTitle("ask")).toBe("Ask Airwise");
  });
});
