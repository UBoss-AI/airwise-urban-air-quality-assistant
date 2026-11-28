/**
 * Named constants shared by the planner, data adapters and API handlers.
 * Every threshold and assumption that shapes advice lives here so it can be
 * reviewed (and cited in the README) in one place.
 */

/** Time zone used for every user-facing clock value. */
export const INDIA_TIME_ZONE = "Asia/Kolkata";
/** Open-Meteo returns local wall-clock times without an offset. */
export const INDIA_UTC_OFFSET = "+05:30";

/** US AQI above which outdoor effort should be reduced ("Unhealthy"). */
export const HIGH_US_AQI = 150;
/** US AQI above which exposure should be minimised ("Very unhealthy"). */
export const SEVERE_US_AQI = 200;
/** Measured PM2.5 (µg/m³) treated as elevated: above CPCB "Satisfactory" (≤ 60). */
export const HIGH_PM25_UG_M3 = 60;
/** Measured PM2.5 (µg/m³) treated as severe: above CPCB "Poor" (≤ 120). */
export const SEVERE_PM25_UG_M3 = 120;

/** Assumed petrol car fuel economy for the commute scenario. */
export const ASSUMED_KM_PER_LITRE = 15;
/** Tailpipe CO2 per litre of petrol (US EPA 8,887 g per US gallon). */
export const PETROL_KG_CO2_PER_LITRE = 2.35;
/** Working days used for the weekly commute scenario. */
export const COMMUTE_DAYS_PER_WEEK = 5;

/** Hours of forecast shown in the chart. */
export const FORECAST_CHART_HOURS = 12;
/** How far ahead a lower-PM2.5 departure may be suggested. */
export const DEPARTURE_LOOKAHEAD_MS = 24 * 60 * 60 * 1000;
/** Automatic refresh interval for readings. */
export const REFRESH_INTERVAL_MS = 15 * 60 * 1000;
/** Debounce applied to location search typing. */
export const PLACE_SEARCH_DEBOUNCE_MS = 280;

/** A station must be this close to represent the selected location. */
export const MAX_STATION_DISTANCE_KM = 30;
/** Cities further than this are not queried for stations. */
export const MAX_STATION_CITY_DISTANCE_KM = 35;
/** Number of nearby city feeds requested per lookup. */
export const MAX_STATION_CITIES = 3;
/** A station reading older than this is not shown as current. */
export const MAX_STATION_AGE_MS = 6 * 60 * 60 * 1000;

/** Upstream request timeouts. */
export const AIR_TIMEOUT_MS = 9_000;
export const STATION_TIMEOUT_MS = 8_000;
export const GEOCODING_TIMEOUT_MS = 7_000;
export const GEMINI_TIMEOUT_MS = 16_000;

/** Chat input bounds, enforced in the browser and on the server. */
export const MIN_QUESTION_LENGTH = 3;
export const MAX_QUESTION_LENGTH = 500;
/** Largest advice request body the server will parse. */
export const MAX_ADVICE_BODY_BYTES = 4_096;

/** Per-visitor request budgets. */
export const ADVICE_RATE_LIMIT = { limit: 8, windowMs: 10 * 60 * 1000 };
export const PLACES_RATE_LIMIT = { limit: 60, windowMs: 60 * 1000 };

/** Location search bounds. */
export const MIN_PLACE_QUERY_LENGTH = 2;
export const MAX_PLACE_QUERY_LENGTH = 60;
export const MAX_PLACE_RESULTS = 6;

export const GEMINI_MODEL_ID = "gemini-3.5-flash-lite";
export const GEMINI_MODEL_LABEL = "Gemini 3.5 Flash Lite";

export const PROFILE_STORAGE_KEY = "airwise-profile";
