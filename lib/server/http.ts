const NO_STORE = { "Cache-Control": "no-store" };

/** JSON response helper shared by the API handlers. */
export function json(
  body: unknown,
  status = 200,
  headers: Record<string, string> = NO_STORE,
): Response {
  return Response.json(body, { status, headers });
}

/** Identifies a visitor for rate limiting using the Cloudflare edge header. */
export function visitorKey(request: Request): string {
  return request.headers.get("cf-connecting-ip") ?? "local";
}

/**
 * True unless a browser marks the request as coming from another site.
 * `Sec-Fetch-Site` is set by the browser itself and cannot be forged by page
 * scripts, and unlike comparing Origin with the request URL it stays correct
 * behind the hosting platform's proxy. Non-browser clients omit the header
 * and remain subject to validation and rate limiting.
 */
export function isSameSiteRequest(request: Request): boolean {
  return request.headers.get("sec-fetch-site") !== "cross-site";
}

/**
 * Fetch options for an upstream GET: a bounded timeout plus the framework's
 * data cache hint so repeated lookups do not hit the provider again.
 */
export function upstreamInit(
  timeoutMs: number,
  revalidateSeconds: number,
): RequestInit {
  return {
    signal: AbortSignal.timeout(timeoutMs),
    next: { revalidate: revalidateSeconds },
  } as RequestInit;
}
