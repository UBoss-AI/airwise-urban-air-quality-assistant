import {
  adviceRequestSchema,
  buildAdvicePrompt,
  extractAdviceText,
} from "../advice.ts";
import {
  GEMINI_MODEL_ID,
  GEMINI_MODEL_LABEL,
  GEMINI_TIMEOUT_MS,
  MAX_ADVICE_BODY_BYTES,
} from "../constants.ts";
import type { RateLimiter } from "../rate-limit.ts";
import { isSameSiteRequest, json, visitorKey } from "./http.ts";

const GEMINI_ENDPOINT = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL_ID}:generateContent`;

export type AdviceDependencies = {
  /** Server-side Gemini key; never sent to the browser. */
  apiKey: string | undefined;
  rateLimiter: RateLimiter;
  fetchImpl?: typeof fetch;
};

/** Reads a JSON body while refusing oversized or malformed payloads. */
async function readJsonBody(request: Request): Promise<unknown> {
  const text = await request.text();
  if (new TextEncoder().encode(text).length > MAX_ADVICE_BODY_BYTES)
    throw new Error("Request body too large");
  return JSON.parse(text);
}

async function requestGeminiAnswer(
  prompt: string,
  apiKey: string,
  fetchImpl: typeof fetch,
): Promise<string> {
  const response = await fetchImpl(GEMINI_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.35,
        maxOutputTokens: 500,
        thinkingConfig: { thinkingLevel: "MINIMAL" },
      },
    }),
    signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Gemini returned ${response.status}`);
  const answer = extractAdviceText(await response.json());
  if (!answer) throw new Error("Gemini returned no text");
  return answer;
}

/**
 * Handles POST /api/advice: cross-site check, validation, rate limiting and
 * the Gemini call. Upstream details are logged server-side only; the visitor
 * always receives a generic, useful message.
 */
export async function handleAdviceRequest(
  request: Request,
  { apiKey, rateLimiter, fetchImpl = fetch }: AdviceDependencies,
): Promise<Response> {
  if (!isSameSiteRequest(request))
    return json({ error: "Cross-site requests are not allowed." }, 403);
  let body: unknown;
  try {
    body = await readJsonBody(request);
  } catch {
    return json({ error: "Invalid request." }, 400);
  }
  const parsed = adviceRequestSchema.safeParse(body);
  if (!parsed.success)
    return json({ error: "Check your question and profile." }, 400);
  if (!rateLimiter.check(visitorKey(request)))
    return json(
      { error: "Too many questions. Please try again in a few minutes." },
      429,
    );
  if (!apiKey) return json({ error: "AI advice is not configured yet." }, 503);
  try {
    const answer = await requestGeminiAnswer(
      buildAdvicePrompt(parsed.data),
      apiKey,
      fetchImpl,
    );
    return json({ answer, model: GEMINI_MODEL_LABEL });
  } catch (error) {
    console.error("Gemini request failed: " + String(error));
    return json(
      {
        error:
          "AI advice is temporarily unavailable. Your live air plan still works.",
      },
      502,
    );
  }
}
