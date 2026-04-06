import { NextRequest } from "next/server";

export const runtime = "nodejs";

const CORS_HEADERS: Record<string, string> = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, OPTIONS",
  "access-control-allow-headers": "Content-Type, Range, Authorization",
};

function isAllowedUrl(raw: string) {
  try {
    const u = new URL(raw);
    return u.protocol === "http:" || u.protocol === "https:";
  } catch {
    return false;
  }
}

function isHlsUrl(url: string) {
  return /\.m3u8($|[?#])/i.test(String(url || ""));
}

function rewritePlaylist(playlistText: string, playlistUrl: string, proxyPathPrefix: string) {

  const toAbs = (u: string) => {
    try {
      return new URL(u, playlistUrl).toString();
    } catch {
      return null;
    }
  };

  const toProxy = (abs: string) => `${proxyPathPrefix}${encodeURIComponent(abs)}`;

  const rewriteAttrUris = (line: string) => {
    const reQuoted = /(URI=)("([^"]+)"|'([^']+)')/gi;
    const reBare = /(URI=)([^,\s]+)/gi;

    let out = line.replace(reQuoted, (_m, p1, p2, g3, g4) => {
      const raw = String(g3 || g4 || "");
      const abs = toAbs(raw);
      if (!abs) return `${p1}${p2}`;
      const quote = p2.startsWith("'") ? "'" : '"';
      return `${p1}${quote}${toProxy(abs)}${quote}`;
    });

    out = out.replace(reBare, (_m, p1, raw) => {
      const abs = toAbs(String(raw || ""));
      if (!abs) return `${p1}${raw}`;
      return `${p1}${toProxy(abs)}`;
    });

    return out;
  };

  return playlistText
    .split(/\r?\n/)
    .map((line) => {
      const trimmed = line.trim();
      if (!trimmed) return line;
      if (trimmed.startsWith("#")) {
        if (/URI=/i.test(trimmed)) return rewriteAttrUris(line);
        return line;
      }
      const abs = toAbs(trimmed);
      if (!abs) return line;
      return toProxy(abs);
    })
    .join("\n");
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(request: NextRequest) {
  const url = request.nextUrl.searchParams.get("url") || "";
  if (!url || !isAllowedUrl(url)) {
    return new Response("Invalid url", { status: 400 });
  }

  const range = request.headers.get("range") || undefined;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15000);

  const urlObj = new URL(url);
  const baseHeaders: Record<string, string> = {
    ...(range ? { range } : {}),
    "User-Agent": "Mozilla/5.0",
    Accept: "*/*",
    Referer: urlObj.origin + "/",
    Origin: urlObj.origin,
  };

  const fetchUpstream = (headers: Record<string, string>) =>
    fetch(url, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers,
    });

  let upstream: Response;
  try {
    upstream = await fetchUpstream(baseHeaders);

    if (!upstream.ok && /pixoraa\.cc$/i.test(urlObj.hostname)) {
      const headerAttempts: Record<string, string>[] = [
        // Some hosts reject requests with an Origin header
        (() => {
          const h = { ...baseHeaders };
          delete (h as any).Origin;
          return h;
        })(),
        // Some streams require the shortlink domain as Referer/Origin
        {
          ...baseHeaders,
          Referer: "https://hglink.to/",
          Origin: "https://hglink.to",
        },
        (() => {
          const h = {
            ...baseHeaders,
            Referer: "https://hglink.to/",
            Origin: "https://hglink.to",
          };
          delete (h as any).Origin;
          return h;
        })(),
      ];

      for (const attemptHeaders of headerAttempts) {
        try {
          upstream = await fetchUpstream(attemptHeaders);
          if (upstream.ok) break;
        } catch {
          // continue
        }
      }
    }
  } catch (e) {
    clearTimeout(timeout);
    const aborted = (e as any)?.name === "AbortError";
    return new Response(aborted ? "Upstream timeout" : "Upstream fetch failed", {
      status: aborted ? 504 : 502,
      headers: CORS_HEADERS,
    });
  } finally {
    clearTimeout(timeout);
  }

  const headers = new Headers();

  const passthrough = [
    "content-type",
    "content-length",
    "accept-ranges",
    "content-range",
    "cache-control",
    "etag",
    "last-modified",
  ];

  for (const h of passthrough) {
    const v = upstream.headers.get(h);
    if (v) headers.set(h, v);
  }

  for (const [k, v] of Object.entries(CORS_HEADERS)) headers.set(k, v);

  const ct = upstream.headers.get("content-type") || "";
  const finalUrl = upstream.url || url;
  const treatAsHls = isHlsUrl(finalUrl) || /(application\/vnd\.apple\.mpegurl|application\/x-mpegurl)/i.test(ct);

  if (treatAsHls && upstream.ok) {
    try {
      const text = await upstream.text();
      const proxyPrefix = `${request.nextUrl.origin}/api/media-proxy?url=`;
      const rewritten = rewritePlaylist(text, finalUrl, proxyPrefix);
      headers.set("content-type", "application/vnd.apple.mpegurl");
      headers.delete("content-length");
      return new Response(rewritten, {
        status: upstream.status,
        headers,
      });
    } catch {
    }
  }

  return new Response(upstream.body, {
    status: upstream.status,
    headers,
  });
}
