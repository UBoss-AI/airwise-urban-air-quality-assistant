import { describe, expect, test } from "vitest";
import {
  SECURITY_HEADERS,
  withSecurityHeaders,
} from "../lib/security-headers.ts";

describe("security headers", () => {
  test("every response receives the hardening headers", async () => {
    const secured = withSecurityHeaders(
      new Response("ok", { status: 201, headers: { "X-Custom": "kept" } }),
    );
    expect(secured.status).toBe(201);
    expect(await secured.text()).toBe("ok");
    expect(secured.headers.get("X-Custom")).toBe("kept");
    for (const [name, value] of Object.entries(SECURITY_HEADERS))
      expect(secured.headers.get(name)).toBe(value);
  });

  test("a header already set by a route is not overwritten", () => {
    const secured = withSecurityHeaders(
      new Response(null, { headers: { "Referrer-Policy": "no-referrer" } }),
    );
    expect(secured.headers.get("Referrer-Policy")).toBe("no-referrer");
  });

  test("the content policy only allows the data providers the app uses", () => {
    const policy = SECURITY_HEADERS["Content-Security-Policy"];
    expect(policy).toContain("default-src 'self'");
    expect(policy).toContain("object-src 'none'");
    expect(policy).toContain("frame-ancestors 'self'");
    expect(policy).toContain("https://air-quality-api.open-meteo.com");
    expect(policy).toContain("https://snapdata.dev");
    expect(policy).not.toContain("unsafe-eval");
    expect(policy).not.toMatch(/connect-src[^;]*\*/);
  });

  test("geolocation is limited to the app's own origin", () => {
    expect(SECURITY_HEADERS["Permissions-Policy"]).toContain(
      "geolocation=(self)",
    );
    expect(SECURITY_HEADERS["X-Content-Type-Options"]).toBe("nosniff");
  });
});
