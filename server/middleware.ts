import { NextRequest, NextResponse } from "next/server";

function isAllowedOrigin(origin: string) {
  try {
    const u = new URL(origin);
    const host = u.hostname;
    if (host === "localhost" || host === "127.0.0.1") return true;

    // Allow typical private LAN ranges for local development (when accessing the frontend via IP)
    // 10.0.0.0/8
    if (host.startsWith("10.")) return true;
    // 192.168.0.0/16
    if (host.startsWith("192.168.")) return true;
    // 172.16.0.0 - 172.31.0.0
    if (host.startsWith("172.")) {
      const parts = host.split(".");
      const second = Number(parts[1]);
      if (!Number.isNaN(second) && second >= 16 && second <= 31) return true;
    }

    return false;
  } catch {
    return false;
  }
}

export function middleware(request: NextRequest) {
  const origin = request.headers.get("origin") || "";

  // Preflight handling
  if (request.method === "OPTIONS") {
    // #region agent log
    fetch("http://127.0.0.1:7242/ingest/63122164-3941-41a5-bf82-57b80fc8db74", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ runId: "pre-fix", hypothesisId: "H1", location: "middleware.ts:31", message: "CORS preflight reached", data: { method: request.method, path: request.nextUrl.pathname, origin, allowedOrigin: origin ? isAllowedOrigin(origin) : false }, timestamp: Date.now() }) }).catch(() => {});
    // #endregion
    const res = new NextResponse(null, { status: 204 });
    if (origin && isAllowedOrigin(origin)) {
      res.headers.set("Access-Control-Allow-Origin", origin);
      res.headers.set("Access-Control-Allow-Credentials", "true");
    }
    res.headers.set(
      "Access-Control-Allow-Methods",
      "GET,POST,PUT,PATCH,DELETE,OPTIONS"
    );
    res.headers.set(
      "Access-Control-Allow-Headers",
      "Content-Type, Authorization, X-Requested-With, Cache-Control, Pragma, Expires, Range"
    );
    res.headers.set(
      "Access-Control-Expose-Headers",
      "Content-Range, Accept-Ranges, Content-Length"
    );
    // #region agent log
    fetch("http://127.0.0.1:7242/ingest/63122164-3941-41a5-bf82-57b80fc8db74", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ runId: "pre-fix", hypothesisId: "H2", location: "middleware.ts:49", message: "CORS preflight response headers set", data: { allowMethods: res.headers.get("Access-Control-Allow-Methods"), allowHeaders: res.headers.get("Access-Control-Allow-Headers") }, timestamp: Date.now() }) }).catch(() => {});
    // #endregion
    return res;
  }

  const res = NextResponse.next();
  if (origin && isAllowedOrigin(origin)) {
    res.headers.set("Access-Control-Allow-Origin", origin);
    res.headers.set("Access-Control-Allow-Credentials", "true");
  }
  res.headers.set("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
  res.headers.set(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization, X-Requested-With, Cache-Control, Pragma, Expires, Range"
  );
  res.headers.set(
    "Access-Control-Expose-Headers",
    "Content-Range, Accept-Ranges, Content-Length"
  );
  // #region agent log
  fetch("http://127.0.0.1:7242/ingest/63122164-3941-41a5-bf82-57b80fc8db74", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ runId: "pre-fix", hypothesisId: "H3", location: "middleware.ts:66", message: "CORS headers on non-OPTIONS response", data: { method: request.method, path: request.nextUrl.pathname, allowMethods: res.headers.get("Access-Control-Allow-Methods"), origin }, timestamp: Date.now() }) }).catch(() => {});
  // #endregion
  return res;
}

export const config = {
  matcher: ["/api/:path*", "/auth/:path*", "/admin/:path*", "/movies/:path*", "/notifications/:path*", "/categories", "/resolve-url", "/users/:path*", "/comments", "/media-proxy"],
};
