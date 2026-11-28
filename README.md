# Airwise — Urban Air Quality Assistant

Airwise is a GenAI-powered assistant that helps families plan a lower-exposure, lower-emission day during winter smog. It turns live air readings for a location and a household's own routine into a daily plan, indoor-air steps, a transparent commute-emissions scenario, and conversational answers from Google Gemini.

- **Live app:** https://urban-air-quality-assistant-pwv6.spm-medicare-2463.chatgpt.site/
- **Challenge:** PromptWars Virtual — Challenge 6, Urban Air Quality Assistant

## Chosen vertical

**Urban Air Quality Assistant.** The brief asks for a GenAI assistant that helps families and communities navigate severe winter smog, suggests low-emission daily routines, indoor air quality hacks and sustainable alternatives tailored to location and lifestyle, and clearly explains the direct impact of their choices.

| Brief requirement               | Where Airwise delivers it                                                                                         |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| GenAI-powered assistant         | **Ask Airwise** — Gemini answers grounded in the visitor's city, household, commute and current readings          |
| Tailored to location            | City search, six city shortcuts or device location; nearest CPCB station plus a modelled forecast for that point  |
| Tailored to lifestyle           | Household, commute mode and distance, travel window and outdoor activity drive every recommendation               |
| Low-emission daily routines     | **My plan** — travel, exercise and at-home steps, with a lower-PM2.5 departure hour inside the chosen window      |
| Indoor air quality hacks        | **Indoor air** — source control, filtration, ventilation timing and a low-cost box-fan filter, with honest caveats |
| Sustainable alternatives        | Metro, bus, shared and electric travel suggestions matched to the current commute                                 |
| Direct impact of choices        | Tailpipe CO2 scenario with the full formula and assumptions shown on screen                                       |

## Approach and logic

Airwise separates **facts**, **rules** and **language** so that the AI can explain but never invent.

1. **Facts — data adapters.** Two independent sources are loaded for the selected coordinates: the nearest recent CPCB station PM2.5 measurement and an Open-Meteo / CAMS modelled forecast. Each is validated, labelled with its source, unit and time, and kept separate — a measured concentration is never presented as an AQI, and a forecast is never presented as a measurement.
2. **Rules — deterministic planner.** Pure functions decide the plan. The more cautious of the two sources wins:

   | Condition                                             | Result                                                  |
   | ----------------------------------------------------- | ------------------------------------------------------- |
   | US AQI > 150 **or** station PM2.5 ≥ 60 µg/m³          | Elevated: move or shorten outdoor exercise              |
   | US AQI > 200 **or** station PM2.5 ≥ 120 µg/m³         | Severe: combine trips, N95/FFP2, close windows, HEPA    |
   | Household includes children or older adults           | Adds sensitive-group guidance                           |
   | Forecast hours inside the travel window (next 24 h)   | Suggests the lowest-PM2.5 hour, or says none was found  |

3. **Language — Gemini.** The assistant receives only validated context (city name, household, commute, activity and the two readings) plus fixed rules: do not invent readings or savings, do not claim the air is safe, do not give medical treatment advice. If the model is unavailable the deterministic plan keeps working.

All thresholds and assumptions are named constants in [`lib/constants.ts`](lib/constants.ts).

## How the solution works

```text
Browser (React)                              Cloudflare Worker (edge)
┌──────────────────────────────┐             ┌──────────────────────────────┐
│ useProfile   → localStorage  │             │ GET  /api/places → geocoding │
│ useAirData   → Open-Meteo ───┼── fallback ─▶ GET  /api/air    → Open-Meteo│
│              → CPCB stations │             │ POST /api/advice → Gemini    │
│ buildPlan()  (pure rules)    │             │   validation · rate limit    │
│ useAdviceChat ───────────────┼────────────▶│   server-side API key        │
└──────────────────────────────┘             └──────────────────────────────┘
```

1. The visitor picks a location and preferences. Preferences stay in their browser; there is no account or database.
2. `useAirData` loads the forecast and the nearest station in parallel, refreshes every 15 minutes and when the tab becomes visible, and tags each result with its location so another city's readings are never shown.
3. `buildPlan` produces the headline, travel, activity and indoor steps, the lower-PM2.5 departure option and the commute scenario.
4. A question is sent to `POST /api/advice`, which validates the body, rate-limits the visitor, builds the prompt and calls Gemini with a server-side key.
5. Changing the location cancels in-flight requests and clears the conversation.

### Project structure

| Path                    | Responsibility                                                                 |
| ----------------------- | ------------------------------------------------------------------------------ |
| `app/dashboard.tsx`     | Application shell: navigation, dialogs, wiring hooks to views                  |
| `app/components/`       | Presentational views (Today, My plan, Indoor air, Ask), dialogs, chart, modal  |
| `app/hooks/`            | Profile storage, air data loading, place search, chat state                    |
| `app/api/*/route.ts`    | Thin edge routes that delegate to the handlers below                           |
| `lib/server/`           | Framework-free request handlers (testable with plain `Request`/`Response`)     |
| `lib/plan.ts`           | Deterministic planner and commute calculation                                  |
| `lib/air.ts`, `lib/stations.ts`, `lib/open-meteo.ts` | Data normalisation, station selection, provider URLs |
| `lib/advice.ts`         | Request schema, prompt construction, response parsing                          |
| `lib/security-headers.ts`, `lib/rate-limit.ts` | Response hardening and request budgets                  |
| `lib/connector-*`, `scripts/`, `worker/` | Hosting platform adapter (build, preview and Worker entry)     |
| `tests/`                | Unit, API-handler and UI tests                                                 |

## Assumptions

- **Audience and time zone.** Built for Indian cities; all clock times are India Standard Time.
- **Station relevance.** A CPCB station represents the location only if it is within 30 km and its PM2.5 reading is at most six hours old. Otherwise the app says no recent station is available and shows the forecast.
- **Forecast precision.** Open-Meteo / CAMS values are modelled on a coarse grid and can differ substantially from station or street-level conditions. They are labelled as a US AQI forecast.
- **Commute scenario.** `round-trip km ÷ 15 km/L × 2.35 kg CO2/L`. The 15 km/L fuel economy is an assumption; 2.35 kg/L is derived from the US EPA gasoline factor (8,887 g CO2 per US gallon). It counts tailpipe CO2 only and excludes vehicle manufacturing, electricity generation and transit emissions. Working from home claims no saving.
- **Health guidance is general.** Airwise does not diagnose or predict personal health outcomes and directs symptoms to a clinician. A relatively cleaner hour is never described as safe.
- **Plants.** Houseplants are listed as decor, not as a replacement for source control, ventilation or filtration.

## Generative AI

Google **Gemini 3.5 Flash Lite** powers Ask Airwise through `POST /api/advice`. Each prompt contains the fixed safety rules and a JSON context built only from validated fields. The question is sanitised and quoted as data, so text typed by a visitor cannot add prompt lines. Timestamps are given to the model in India Standard Time and answers are returned as plain text. Precise coordinates and the travel window are not sent to the model. Different questions, households or readings produce different answers.

## Security

- The Gemini key is a server-side secret, sent in a request header and never returned or logged.
- Every API input is validated with Zod; the advice body is size-limited and cross-site browser requests are rejected.
- Per-visitor rate limits protect the AI and search endpoints (in-memory per Worker isolate).
- Provider responses are validated before use; upstream errors are logged server-side and replaced with generic messages.
- The Worker adds a Content-Security-Policy restricted to the origins the app uses, plus `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` and HSTS.
- No account, cookies or database; preferences stay in the visitor's browser.

## Accessibility

- Semantic landmarks, one `h1` per view, a skip link, and focus moved to the new view after navigation.
- Dialogs are labelled, trap focus, close on Escape and return focus to the control that opened them.
- Every form control has a label; the active view is marked with `aria-current`.
- The forecast chart has a text summary and a screen-reader table of exact values.
- Air status always includes a text category and units, never colour alone; text colours were darkened to meet WCAG AA contrast on the light surfaces.
- Loading, error and chat updates are announced; motion respects `prefers-reduced-motion`.
- Responsive from 390 px mobile to desktop with no horizontal scrolling.

## Testing

```bash
npm run check          # lint + type check + tests with coverage
npm test               # tests only
npm run test:coverage  # tests with a coverage report and thresholds
```

139 Vitest tests cover:

- **Rules and data** — AQI bands, thresholds, departure selection (including windows past midnight), commute arithmetic, payload validation, station freshness and distance.
- **API handlers** — validation, body size, cross-site rejection, rate limiting, missing key, upstream failures, malformed provider data and the success path for all three endpoints.
- **Prompt safety and formatting** — injection attempts, omitted coordinates, input limits, India-time timestamps and Markdown-free answers.
- **UI (Testing Library + jsdom)** — the full dashboard flow with a mocked network: readings, outage and retry, preference changes, saved profiles, chat success and failure, location change, plus dialog focus management and chart text alternatives.

Coverage thresholds (90% lines, functions and statements; 80% branches) are enforced, and GitHub Actions runs the same checks on every push.

## Run locally

Requires Node.js 22.13 or later.

```bash
npm install
npm run dev
```

To use the assistant locally, provide `GEMINI_API_KEY` as a server environment variable (see `.env.example`). Never put it in client code or commit it. The production deployment stores it as a hosting secret.

## Data sources

- CPCB station data via data.gov.in, mirrored by Snapdata: https://snapdata.dev/docs/datasets/aqi/ and https://data.gov.in/resource/real-time-air-quality-index-various-locations
- Open-Meteo air quality and geocoding: https://open-meteo.com/en/docs/air-quality-api and https://open-meteo.com/en/docs/geocoding-api
- WHO personal interventions: https://www.who.int/news-room/questions-and-answers/item/air-pollution-personal-interventions-and-risk-communication
- US EPA indoor air quality: https://www.epa.gov/indoor-air-quality-iaq/improving-indoor-air-quality
- US EPA DIY air cleaners: https://www.epa.gov/air-research/research-diy-air-cleaners-reduce-wildfire-smoke-indoors
- US EPA gasoline emissions factor: https://www.epa.gov/greenvehicles/greenhouse-gas-emissions-typical-passenger-vehicle

## Technology

Next.js-compatible Vinext on Cloudflare Workers, React 19, TypeScript, Zod, Vitest and Testing Library, Open-Meteo, CPCB station data and the Gemini API.
