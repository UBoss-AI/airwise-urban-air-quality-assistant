// @vitest-environment jsdom
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import Dashboard from "../../app/dashboard";
import { PROFILE_STORAGE_KEY } from "../../lib/constants";
import { forecastPayload, mockNetwork } from "./fixtures";

const mainNav = () =>
  within(screen.getByRole("navigation", { name: "Main navigation" }));
const goTo = (user: ReturnType<typeof userEvent.setup>, name: string) =>
  user.click(mainNav().getByRole("button", { name }));

beforeEach(() => {
  localStorage.clear();
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
});
afterEach(() => vi.unstubAllGlobals());

describe("Dashboard", () => {
  test("shows the measured station reading and a cautious plan", async () => {
    mockNetwork();
    render(<Dashboard />);
    expect(await screen.findByText("ITO, Delhi - CPCB")).toBeInTheDocument();
    expect(screen.getByText("187")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Keep exposure low today" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: /Hourly PM2.5 forecast/ }),
    ).toBeInTheDocument();
  });

  test("falls back to the labelled model forecast without a station", async () => {
    mockNetwork({
      stationIndex: () => Response.json({ cities: [] }),
      forecast: () => Response.json(forecastPayload(120)),
    });
    render(<Dashboard />);
    expect(await screen.findByText("US AQI · forecast")).toBeInTheDocument();
    expect(
      screen.getByText("Unhealthy for sensitive groups"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: "Plan around your local conditions",
      }),
    ).toBeInTheDocument();
  });

  test("reports a forecast outage, keeps station advice and can retry", async () => {
    const user = userEvent.setup();
    let forecastWorks = false;
    const fetchMock = mockNetwork({
      forecast: () =>
        forecastWorks
          ? Response.json(forecastPayload())
          : new Response(null, { status: 503 }),
    });
    render(<Dashboard />);
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Forecast is unavailable right now");
    expect(await screen.findByText("ITO, Delhi - CPCB")).toBeInTheDocument();
    expect(screen.getByText("Forecast unavailable")).toBeInTheDocument();
    const callsBeforeRetry = fetchMock.mock.calls.length;
    forecastWorks = true;
    await user.click(within(alert).getByRole("button", { name: /Retry/ }));
    await waitFor(() =>
      expect(screen.queryByRole("alert")).not.toBeInTheDocument(),
    );
    expect(fetchMock.mock.calls.length).toBeGreaterThan(callsBeforeRetry);
    expect(screen.getByText("Model forecast: 212 US AQI")).toBeInTheDocument();
  });

  test("never shows air data when every source fails", async () => {
    mockNetwork({
      forecast: () => new Response(null, { status: 503 }),
      stationIndex: () => new Response(null, { status: 503 }),
    });
    render(<Dashboard />);
    expect(
      await screen.findByText("Air data could not be loaded."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Your plan is loading" }),
    ).toBeInTheDocument();
  });

  test("marks the active view for assistive technology and moves focus", async () => {
    const user = userEvent.setup();
    mockNetwork();
    render(<Dashboard />);
    expect(mainNav().getByRole("button", { name: "Today" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await goTo(user, "Indoor air");
    expect(
      mainNav().getByRole("button", { name: "Indoor air" }),
    ).toHaveAttribute("aria-current", "page");
    expect(
      mainNav().getByRole("button", { name: "Today" }),
    ).not.toHaveAttribute("aria-current");
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Cleaner air starts at home",
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("main")).toHaveFocus();
    expect(
      screen.getByText(/do not replace ventilation or particle filtration/),
    ).toBeInTheDocument();
  });

  test("offers a skip link to the main content", () => {
    mockNetwork();
    render(<Dashboard />);
    expect(
      screen.getByRole("link", { name: "Skip to main content" }),
    ).toHaveAttribute("href", "#main-content");
    expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
  });

  test("recalculates impact when preferences change and saves them locally", async () => {
    const user = userEvent.setup();
    mockNetwork();
    render(<Dashboard />);
    await screen.findByText("ITO, Delhi - CPCB");
    expect(screen.getByText("2.5 kg CO₂/day")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Open preferences" }));
    const distance = screen.getByLabelText("One-way commute distance (km)");
    await user.clear(distance);
    await user.type(distance, "30");
    await user.click(screen.getByRole("button", { name: /Save my plan/ }));
    expect(screen.getByText("9.4 kg CO₂/day")).toBeInTheDocument();
    expect(
      JSON.parse(localStorage.getItem(PROFILE_STORAGE_KEY) ?? "{}").oneWayKm,
    ).toBe(30);

    await user.click(screen.getByRole("button", { name: "Open preferences" }));
    await user.selectOptions(screen.getByLabelText("Usual commute"), "home");
    await user.keyboard("{Escape}");
    expect(
      screen.getByRole("heading", { name: "A commute-free day" }),
    ).toBeInTheDocument();
    expect(screen.getByText("0.0 kg CO₂/day")).toBeInTheDocument();
  });

  test("restores a saved profile and ignores a corrupted one", async () => {
    mockNetwork();
    localStorage.setItem(
      PROFILE_STORAGE_KEY,
      JSON.stringify({ city: "Mumbai", latitude: 19.076, longitude: 72.8777 }),
    );
    const { unmount } = render(<Dashboard />);
    expect(
      screen.getByRole("button", { name: /currently Mumbai/ }),
    ).toBeInTheDocument();
    unmount();
    localStorage.setItem(PROFILE_STORAGE_KEY, "{broken");
    render(<Dashboard />);
    expect(
      screen.getByRole("button", { name: /currently Delhi/ }),
    ).toBeInTheDocument();
  });

  test("answers a question using the current context", async () => {
    const user = userEvent.setup();
    const fetchMock = mockNetwork();
    render(<Dashboard />);
    await screen.findByText("ITO, Delhi - CPCB");
    await goTo(user, "Ask Airwise");
    await user.click(
      screen.getByRole("button", { name: /child to play outside/ }),
    );
    expect(
      await screen.findByText("Keep outdoor play short today."),
    ).toBeInTheDocument();
    const adviceCall = fetchMock.mock.calls.find(
      ([url]) => String(url) === "/api/advice",
    );
    const body = JSON.parse(String(adviceCall?.[1]?.body));
    expect(body.question).toBe("Is it okay for my child to play outside?");
    expect(body.profile.city).toBe("Delhi");
    expect(body.station.station).toBe("ITO, Delhi - CPCB");
    expect(body.air.aqi).toBe(212);
  });

  test("shows a clear message when the AI service fails", async () => {
    const user = userEvent.setup();
    mockNetwork({
      advice: () =>
        Response.json(
          { error: "AI advice is temporarily unavailable." },
          { status: 502 },
        ),
    });
    render(<Dashboard />);
    await screen.findByText("ITO, Delhi - CPCB");
    await goTo(user, "Ask Airwise");
    await user.type(
      screen.getByLabelText("Ask Airwise a question"),
      "Is a mask needed?{Enter}",
    );
    expect(
      await screen.findByText("AI advice is temporarily unavailable."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Send question" }),
    ).toBeDisabled();
  });

  test("changing location reloads data and clears the previous conversation", async () => {
    const user = userEvent.setup();
    const fetchMock = mockNetwork();
    render(<Dashboard />);
    await screen.findByText("ITO, Delhi - CPCB");
    await goTo(user, "Ask Airwise");
    await user.click(screen.getByRole("button", { name: /commute cleaner/ }));
    await screen.findByText("Keep outdoor play short today.");

    await user.click(screen.getByRole("button", { name: /Change location/ }));
    await user.click(screen.getByRole("button", { name: /Mumbai/ }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(
      screen.queryByText("Keep outdoor play short today."),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText("Context-aware advice for Mumbai"),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(([url]) =>
          String(url).includes("latitude=19.076"),
        ),
      ).toBe(true),
    );
  });
});
