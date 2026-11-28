# Airwise — Urban Air Quality Assistant

Airwise helps families plan a lower-exposure day during urban smog. It combines a live modelled air outlook with household and commute preferences, gives practical travel and indoor-air steps, explains a transparent petrol-car emissions scenario, and answers questions through Gemini.

## What works

- City search or device location; six useful Indian city shortcuts
- Nearest recent CPCB station PM2.5 measurement with station name, distance and update time, sourced via data.gov.in / Snapdata
- Separately labelled modelled US AQI and hourly PM2.5 forecast from Open-Meteo / CAMS
- Household, commute distance and time-window preferences saved locally
- Deterministic daily plan with a lower-PM2.5 departure option within the user's chosen window; nearby station data still drives core guidance if the model forecast is unavailable
- Indoor source-control, filtration, ventilation and DIY cleaner guidance
- Direct tailpipe CO2 scenario with visible assumptions
- Server-side Gemini chat using the current location, air outlook and preferences
- Responsive desktop and mobile layouts with loading and error states; readings refresh every 15 minutes and when the tab becomes visible again

## Run locally

Requires Node.js 22.13 or later.

1. Run npm install.
2. Run npm run dev.
3. Open the local URL shown by the development server.
4. To test AI locally, provide GEMINI_API_KEY as a server environment variable. Never put it in client code or commit it to the repository.

The production deployment stores GEMINI_API_KEY as a secret in Sites environment variables.

## Checks

- npm run build
- npx tsc --noEmit
- npm run lint
- npm test

The automated suite covers provider payload validation, station freshness and selection, direct/fallback loading, AI request and response contracts, planning rules, and emissions calculations. The public app is also checked on a 390px mobile viewport.

## Data and safety notes

Airwise shows the closest CPCB PM2.5 station within 30 km if its reading is no more than six hours old. The CPCB data is mirrored through Snapdata and refreshed about every three hours. This is a measured pollutant concentration in µg/m³, not an official India AQI. If no recent nearby station is available, the app says so and shows the model forecast. Airwise requests Open-Meteo air data directly in the browser, with a server fallback, to avoid shared server IP rate limits. Its US AQI and hourly PM2.5 are modelled forecasts and can differ substantially from station measurements or street-level conditions. Advice is general and is not medical care. Houseplants are listed as decor, not as a replacement for source control, ventilation, or filtration.

Missing or null provider values are rejected rather than shown as zero. The fallback endpoint rejects missing or invalid coordinates and has a bounded timeout. The app does not reuse another location's readings or AI answer after a location change. The displayed station time allows users to judge the age of each reading.

The travel figure is a comparison against a petrol car: round-trip km divided by an assumed 15 km/L, multiplied by 2.35 kg tailpipe CO2 per litre. It excludes vehicle manufacturing and the emissions of alternative travel. The fuel factor follows the US EPA gasoline tailpipe emissions factor.

## Sources

- Open-Meteo air quality: https://open-meteo.com/en/docs/air-quality-api
- CPCB station data mirror and methodology: https://snapdata.dev/docs/datasets/aqi/
- CPCB data.gov.in dataset: https://data.gov.in/resource/real-time-air-quality-index-various-locations
- Open-Meteo geocoding: https://open-meteo.com/en/docs/geocoding-api
- WHO personal interventions: https://www.who.int/news-room/questions-and-answers/item/air-pollution-personal-interventions-and-risk-communication
- US EPA indoor air: https://www.epa.gov/indoor-air-quality-iaq/improving-indoor-air-quality
- US EPA DIY air cleaners: https://www.epa.gov/air-research/research-diy-air-cleaners-reduce-wildfire-smoke-indoors
- US EPA gasoline emissions factor: https://www.epa.gov/greenvehicles/greenhouse-gas-emissions-typical-passenger-vehicle

## Technology

Next.js-compatible Vinext on Cloudflare Workers, React, TypeScript, CSS, Open-Meteo API, Gemini API. No account or database is required for users; preferences remain in their browser.
