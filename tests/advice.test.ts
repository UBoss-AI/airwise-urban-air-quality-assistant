import { test } from "vitest";
import assert from "node:assert/strict";
import {
  adviceRequestSchema,
  buildAdvicePrompt,
  extractAdviceText,
} from "../lib/advice.ts";
import { defaultProfile } from "../lib/profile.ts";

const station = {
  station: "Central Delhi",
  city: "Delhi",
  pm25: 210,
  updatedAt: "2026-11-28T02:30:00Z",
  distanceKm: 1.7,
};
const request = {
  question: "Can my child play outdoors?",
  profile: defaultProfile,
  air: null,
  station,
};

test("AI request accepts measured station data without a model forecast", () => {
  assert.equal(adviceRequestSchema.safeParse(request).success, true);
});

test("AI request rejects missing environmental context", () => {
  assert.equal(
    adviceRequestSchema.safeParse({ ...request, station: null }).success,
    false,
  );
});

test("AI request validates question length and station distance", () => {
  assert.equal(
    adviceRequestSchema.safeParse({ ...request, question: "Hi" }).success,
    false,
  );
  assert.equal(
    adviceRequestSchema.safeParse({
      ...request,
      station: { ...station, distanceKm: 60 },
    }).success,
    false,
  );
});

test("AI prompt distinguishes measured concentration from model AQI", () => {
  const parsed = adviceRequestSchema.parse(request);
  const prompt = buildAdvicePrompt(parsed);
  assert.match(prompt, /not an AQI/);
  assert.match(prompt, /Central Delhi/);
  assert.match(prompt, /210/);
  assert.match(prompt, /modelForecast":null/);
});

test("AI response extraction rejects empty or malformed provider output", () => {
  assert.equal(
    extractAdviceText({
      candidates: [
        { content: { parts: [{ text: " Stay " }, { text: "inside. " }] } },
      ],
    }),
    "Stay inside.",
  );
  assert.equal(extractAdviceText({ candidates: [] }), null);
  assert.equal(extractAdviceText({ error: "unavailable" }), null);
});
