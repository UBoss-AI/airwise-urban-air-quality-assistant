import { handleAirRequest } from "@/lib/server/air-handler";

export const runtime = "edge";

export function GET(request: Request) {
  return handleAirRequest(request);
}
