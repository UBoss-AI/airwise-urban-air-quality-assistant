import { env } from "cloudflare:workers";
import { ADVICE_RATE_LIMIT } from "@/lib/constants";
import { createRateLimiter } from "@/lib/rate-limit";
import { handleAdviceRequest } from "@/lib/server/advice-handler";

export const runtime = "edge";

const rateLimiter = createRateLimiter(ADVICE_RATE_LIMIT);

export function POST(request: Request) {
  const { GEMINI_API_KEY } = env as unknown as { GEMINI_API_KEY?: string };
  return handleAdviceRequest(request, { apiKey: GEMINI_API_KEY, rateLimiter });
}
