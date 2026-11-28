import { PLACES_RATE_LIMIT } from "@/lib/constants";
import { createRateLimiter } from "@/lib/rate-limit";
import { handlePlacesRequest } from "@/lib/server/places-handler";

export const runtime = "edge";

const rateLimiter = createRateLimiter(PLACES_RATE_LIMIT);

export function GET(request: Request) {
  return handlePlacesRequest(request, rateLimiter);
}
