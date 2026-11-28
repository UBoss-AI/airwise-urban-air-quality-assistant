import { env } from "cloudflare:workers";
import { NextRequest, NextResponse } from "next/server";
import {
  adviceRequestSchema,
  buildAdvicePrompt,
  extractAdviceText,
} from "@/lib/advice";

export const runtime = "edge";

const requests = new Map<string, { count: number; resetAt: number }>();

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
  const parsed = adviceRequestSchema.safeParse(body);
  if (!parsed.success)
    return NextResponse.json(
      { error: "Check your question and profile." },
      { status: 400 },
    );
  const visitor = request.headers.get("cf-connecting-ip") ?? "local";
  const now = Date.now();
  const bucket = requests.get(visitor);
  if (bucket && bucket.resetAt > now && bucket.count >= 8)
    return NextResponse.json(
      { error: "Too many questions. Please try again in a few minutes." },
      { status: 429 },
    );
  if (requests.size > 1000)
    for (const [key, value] of requests)
      if (value.resetAt <= now) requests.delete(key);
  requests.set(
    visitor,
    bucket && bucket.resetAt > now
      ? { ...bucket, count: bucket.count + 1 }
      : { count: 1, resetAt: now + 10 * 60_000 },
  );
  const apiKey = (env as unknown as Record<string, string>).GEMINI_API_KEY;
  if (!apiKey)
    return NextResponse.json(
      { error: "AI advice is not configured yet." },
      { status: 503 },
    );
  const prompt = buildAdvicePrompt(parsed.data);
  try {
    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.35,
            maxOutputTokens: 500,
            thinkingConfig: { thinkingLevel: "MINIMAL" },
          },
        }),
        signal: AbortSignal.timeout(16000),
      },
    );
    if (!response.ok) throw new Error(`Gemini returned ${response.status}`);
    const answer = extractAdviceText(await response.json());
    if (!answer) throw new Error("Gemini returned no text");
    return NextResponse.json({ answer, model: "Gemini 3.5 Flash Lite" });
  } catch (error) {
    console.error("Gemini request failed: " + String(error));
    return NextResponse.json(
      {
        error:
          "AI advice is temporarily unavailable. Your live air plan still works.",
      },
      { status: 502 },
    );
  }
}
