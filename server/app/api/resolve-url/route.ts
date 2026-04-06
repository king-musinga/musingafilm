import { NextRequest, NextResponse } from "next/server";
import vm from "node:vm";

export const runtime = "nodejs";

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS, DELETE",
  "Access-Control-Allow-Headers": "Content-Type, Authorization",
};

function jsonWithCors(body: any, init?: number | ResponseInit) {
  const res = NextResponse.json(body, typeof init === "number" ? { status: init } : init);
  for (const [k, v] of Object.entries(CORS_HEADERS)) res.headers.set(k, v);
  return res;
}

function extractHgcloudDestinationsFromMainJs(js: string) {
  if (!js || typeof js !== "string") return [] as string[];
  // main.js builds: const finalURL='https://'+destination+url.pathname+url.search+url.hash;
  // destination comes from arrays like: const main=[ 'x....com', ... ]
  const out: string[] = [];
  const arrays = ["main", "dmca"]; // keep small, these are the two used by the script
  for (const name of arrays) {
    const re = new RegExp(`const\\s+${name}\\s*=\\s*\\[([^\\]]+)\\]`, "m");
    const m = js.match(re);
    if (!m?.[1]) continue;
    const block = m[1];
    const sRe = /'([^']+)'/g;
    let sm: RegExpExecArray | null;
    while ((sm = sRe.exec(block))) {
      if (sm[1]) out.push(String(sm[1]));
    }
  }
  return uniqNonEmpty(out);
}

async function tryResolveHgcloudRedirectCandidates(
  hgUrl: string,
  deadlineMs: number,
  trace?: (step: string, data?: any) => void
) {
  try {
    const u = new URL(hgUrl);
    if (!/hgcloud\.to$/i.test(u.hostname)) return null;

    const html = await fetchText(hgUrl, deadlineMs);
    trace?.("hgcloud_fetch_html", { ok: Boolean(html), len: html ? html.length : 0 });
    if (!html) return null;

    const scriptSrcs = extractScriptSrcs(html, hgUrl);
    const mainJs = scriptSrcs.find((s) => /\/main\.js(\?|$)/i.test(s)) || `${u.origin}/main.js`;
    trace?.("hgcloud_main_js", { scriptCount: scriptSrcs.length, mainJs });

    const js = await fetchText(mainJs, deadlineMs);
    trace?.("hgcloud_fetch_main_js", { ok: Boolean(js), len: js ? js.length : 0 });
    if (!js) return null;

    const destinations = extractHgcloudDestinationsFromMainJs(js);
    trace?.("hgcloud_destinations", { count: destinations.length, sample: destinations.slice(0, 5) });
    if (!destinations.length) return null;

    // Build candidate landing URLs based on how the script constructs finalURL.
    const pathAndQuery = `${u.pathname || ""}${u.search || ""}${u.hash || ""}`;
    const candidates = destinations
      .map((d) => `https://${d}${pathAndQuery}`)
      .filter((c) => !/^https?:\/\/hgcloud\.to\//i.test(c));

    return uniqNonEmpty(candidates).slice(0, 8);
  } catch {
    return null;
  }
}

function isAbortError(err: unknown) {
  const anyErr = err as any;
  const name = String(anyErr?.name || "");
  const message = String(anyErr?.message || "");
  return name === "AbortError" || /aborted/i.test(message);
}

function remainingMs(deadlineMs: number, maxMs: number) {
  const left = deadlineMs - Date.now();
  if (left <= 0) return 0;
  return Math.min(maxMs, left);
}

function makeAbortError(message: string) {
  const e: any = new Error(message);
  e.name = "AbortError";
  return e as Error;
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function DELETE(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const url = String(body?.url || "").trim();
    if (!url) {
      return jsonWithCors({ success: false, message: "url is required" }, 400);
    }
    const cacheKey = `${CACHE_VERSION}:${url}`;
    const deleted = cache.delete(cacheKey);
    return jsonWithCors({ success: true, deleted, cacheKey });
  } catch (e: any) {
    console.error("DELETE /resolve-url:", e);
    return jsonWithCors({ success: false, message: "Server error", details: e?.message || String(e) }, 500);
  }
}

function extractIdFromPath(anyUrl: string) {
  try {
    const u = new URL(anyUrl);
    const parts = String(u.pathname || "")
      .split("/")
      .map((p) => p.trim())
      .filter(Boolean);
    const last = parts.length ? parts[parts.length - 1] : "";
    return last || null;
  } catch {
    return null;
  }
}

async function tryPixoraaIdCandidates(
  id: string,
  deadlineMs: number,
  headerSets: Array<Record<string, string> | undefined>
) {
  const candidates = [`https://pixoraa.cc/${id}.m3u8`, `https://pixoraa.cc/${id}.mp4`];
  for (const c of candidates) {
    if (Date.now() > deadlineMs) return null;
    for (const headers of headerSets) {
      if (Date.now() > deadlineMs) return null;
      const ok = (await tryDirectByHead(c, deadlineMs, headers)) || (await tryDirectByProbe(c, deadlineMs, headers));
      if (ok) return ok;
    }
  }
  return null;
}

function extractPixoraaIdsFromHtml(html: string) {
  if (!html || typeof html !== "string") return [] as string[];
  const ids: string[] = [];
  const re = /https?:\/\/pixoraa\.cc\/([a-zA-Z0-9]{6,})/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    if (m[1]) ids.push(m[1]);
  }
  return uniqNonEmpty(ids);
}

const CACHE_TTL_MS = 60 * 60 * 1000;
const NEGATIVE_CACHE_TTL_MS = 2 * 60 * 1000;
const CACHE_VERSION = 2;
const cache = new Map<
  string,
  { expiresAt: number; value: { resolvedUrl: string; directMediaUrl: string | null } }
>();

function normalizeUrlText(raw: string) {
  let s = String(raw || "").trim();
  if (!s) return "";
  if ((s.startsWith("\"") && s.endsWith("\"")) || (s.startsWith("'") && s.endsWith("'"))) {
    s = s.slice(1, -1);
  }
  s = s.replace(/\\u0026/gi, "&").replace(/&amp;/gi, "&");
  s = s.replace(/\\\//g, "/");
  s = s.replace(/\\x2f/gi, "/");
  s = s.replace(/\\/g, "");
  try {
    if (/%[0-9a-f]{2}/i.test(s)) s = decodeURIComponent(s);
  } catch {
  }
  return s.trim();
}

function extractEscapedHttpUrls(text: string) {
  if (!text || typeof text !== "string") return [] as string[];
  const found: string[] = [];
  const re = /https?:\\\/\\\/[0-9a-zA-Z\-._~%!$&'()*+,;=:@\/?#\[\]]+/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m[0]) found.push(normalizeUrlText(m[0]));
  }
  return uniqNonEmpty(found).filter((u) => /^https?:\/\//i.test(u));
}

function extractBase64HttpUrls(text: string) {
  if (!text || typeof text !== "string") return [] as string[];
  const out: string[] = [];
  const re = /(aHR0cHM6Ly8[0-9A-Za-z+/=]{16,}|aHR0cDovLw[0-9A-Za-z+/=]{16,})/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const token = String(m[1] || "").trim();
    if (!token) continue;
    try {
      const decoded = Buffer.from(token, "base64").toString("utf8");
      const norm = normalizeUrlText(decoded);
      if (/^https?:\/\//i.test(norm)) out.push(norm);
    } catch {
    }
  }
  return uniqNonEmpty(out);
}

function extractDirectMediaUrl(html: string) {
  if (!html || typeof html !== "string") return null;
  // Look for common direct media links inside HTML/JS
  const base64 = extractBase64HttpUrls(html);
  for (const u of base64) {
    const norm = normalizeUrlText(u);
    if (/\.(m3u8|mp4|webm|ogg)($|[?#])/i.test(norm)) return norm;
  }

  const escaped = extractEscapedHttpUrls(html);
  for (const u of escaped) {
    const norm = normalizeUrlText(u);
    if (/\.(m3u8|mp4|webm|ogg)($|[?#])/i.test(norm)) return norm;
  }

  const patterns = [
    /(https?:\/\/[^\s"'<>]+\.m3u8[^\s"'<>]*)/i,
    /(https?:\/\/[^\s"'<>]+\.mp4[^\s"'<>]*)/i,
    /(https?:\/\/[^\s"'<>]+\.webm[^\s"'<>]*)/i,
    /(https?:\/\/[^\s"'<>]+\.ogg[^\s"'<>]*)/i,
  ];
  for (const p of patterns) {
    const m = html.match(p);
    if (m && m[1]) return normalizeUrlText(m[1]);
  }
  return null;
}

function uniqNonEmpty(items: Array<string | null | undefined>) {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const it of items) {
    const v = String(it || "").trim();
    if (!v) continue;
    const key = v;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(v);
  }
  return out;
}

function absolutizeUrl(maybeUrl: string, baseUrl: string) {
  try {
    return new URL(maybeUrl, baseUrl).toString();
  } catch {
    return null;
  }
}

async function fetchText(url: string, deadlineMs?: number) {
  const controller = new AbortController();
  const max = deadlineMs ? remainingMs(deadlineMs, 6000) : 6000;
  if (max <= 0) return null;
  const timeout = setTimeout(() => controller.abort(), max);
  try {
    const res = await fetch(url, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0",
        Accept: "*/*",
      },
    });
    return await res.text();
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

function extractScriptSrcs(html: string, baseUrl: string) {
  const found: string[] = [];
  if (!html || typeof html !== "string") return found;
  const re = /<script[^>]+src=["']([^"']+)["'][^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    if (m[1]) found.push(m[1]);
  }
  return uniqNonEmpty(found)
    .map((u) => absolutizeUrl(u, baseUrl))
    .filter((u): u is string => !!u);
}

function extractMetaRefreshUrls(html: string, baseUrl: string) {
  const out: string[] = [];
  if (!html || typeof html !== "string") return out;
  const re = /<meta[^>]+http-equiv=["']?refresh["']?[^>]+content=["']([^"']+)["'][^>]*>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const content = String(m[1] || "");
    const um = content.match(/url\s*=\s*([^;\s]+)/i);
    if (um?.[1]) out.push(um[1]);
  }
  return uniqNonEmpty(out)
    .map((u) => absolutizeUrl(u, baseUrl))
    .filter((u): u is string => !!u);
}

function extractInlineLocationUrls(html: string, baseUrl: string) {
  const out: string[] = [];
  if (!html || typeof html !== "string") return out;
  const patterns = [
    /(?:window\.)?location\.href\s*=\s*(["'])(.+?)\1/gi,
    /(?:window\.)?location\s*=\s*(["'])(.+?)\1/gi,
    /(?:window\.)?location\.(?:assign|replace)\(\s*(["'])(.+?)\1\s*\)/gi,
  ];
  for (const re of patterns) {
    let m: RegExpExecArray | null;
    while ((m = re.exec(html))) {
      if (m[2]) out.push(m[2]);
    }
  }
  return uniqNonEmpty(out)
    .map((u) => absolutizeUrl(u, baseUrl))
    .filter((u): u is string => !!u);
}

async function tryResolveHglinkRedirectCandidates(
  hgUrl: string,
  deadlineMs: number,
  trace?: (step: string, data?: any) => void
) {
  try {
    const urlObj = new URL(hgUrl);
    if (!/hglink\.to$/i.test(urlObj.hostname)) return null;

    const html = await fetchText(hgUrl, deadlineMs);
    trace?.("hglink_fetch_html", { ok: Boolean(html), len: html ? html.length : 0 });
    if (!html) return null;

    const htmlCandidates = uniqNonEmpty([
      ...extractMetaRefreshUrls(html, hgUrl),
      ...extractInlineLocationUrls(html, hgUrl),
      ...extractCandidateUrls(html, hgUrl),
    ]).filter((u) => !/^https?:\/\/hglink\.to\//i.test(u));
    if (htmlCandidates.length) {
      trace?.("hglink_html_candidates", { count: htmlCandidates.length, sample: htmlCandidates.slice(0, 3) });
    }

    const scriptSrcs = extractScriptSrcs(html, hgUrl);
    const mainJs = scriptSrcs.find((s) => /\/main\.js(\?|$)/i.test(s)) || `${urlObj.origin}/main.js`;
    trace?.("hglink_main_js", { scriptCount: scriptSrcs.length, mainJs });

    const js = await fetchText(mainJs, deadlineMs);
    trace?.("hglink_fetch_main_js", { ok: Boolean(js), len: js ? js.length : 0 });
    if (!js) return htmlCandidates.length ? htmlCandidates : null;

    const variants = [0, 0.2, 0.4, 0.6, 0.8, 0.99];
    const out: string[] = [];
    for (const r of variants) {
      if (Date.now() > deadlineMs) break;

      const initialUrl = new URL(hgUrl);
      const locState: any = {
        href: hgUrl,
        origin: initialUrl.origin,
        pathname: initialUrl.pathname,
        search: initialUrl.search,
        hash: initialUrl.hash,
      };

      const setHref = (value: any) => {
        const raw = String(value || "").trim();
        if (!raw) return;
        try {
          const next = new URL(raw, hgUrl).toString();
          locState.href = next;
          const u2 = new URL(next);
          locState.origin = u2.origin;
          locState.pathname = u2.pathname;
          locState.search = u2.search;
          locState.hash = u2.hash;
        } catch {
          locState.href = raw;
        }
      };

      const locationObj: any = {
        get href() {
          return locState.href;
        },
        set href(v: any) {
          setHref(v);
        },
        get origin() {
          return locState.origin;
        },
        get pathname() {
          return locState.pathname;
        },
        get search() {
          return locState.search;
        },
        get hash() {
          return locState.hash;
        },
        assign: (v: any) => setHref(v),
        replace: (v: any) => setHref(v),
      };

      const immediateTimer = (fn: any) => {
        try {
          if (typeof fn === "function") fn();
        } catch {
          // ignore
        }
        return 0;
      };

      const win: any = {};
      Object.defineProperty(win, "location", {
        get: () => locationObj,
        set: (v: any) => {
          if (v && typeof v === "object" && typeof (v as any).href === "string") setHref((v as any).href);
          else setHref(v);
        },
      });

      const doc: any = {
        location: locationObj,
        readyState: "complete",
        referrer: "",
        cookie: "",
        querySelector: () => null,
        querySelectorAll: () => [],
        getElementById: () => null,
        getElementsByTagName: () => [],
        createElement: () => ({
          style: {},
          setAttribute: () => {},
          getAttribute: () => null,
          appendChild: () => {},
          remove: () => {},
        }),
        body: { appendChild: () => {}, removeChild: () => {} },
        head: { appendChild: () => {}, removeChild: () => {} },
        documentElement: {},
        addEventListener: (_: any, cb: any) => {
          try {
            if (typeof cb === "function") cb();
          } catch {
            // ignore
          }
        },
        removeEventListener: () => {},
      };

      const mathStub = new Proxy({}, {
        get(_, prop) {
          if (prop in Math) return Math[prop as keyof Math];
          const fn = (...args: any[]) => {
            trace?.("hglink_sandbox_math_proxy", { prop, argsCount: args.length });
            return 0;
          };
          fn.floor = fn;
          fn.random = Math.random;
          return fn;
        },
        set(_, prop, value) {
          (Math as any)[prop] = value;
          return true;
        },
      });

      const fetchStub = async (url: any, opts?: any) => {
        trace?.("hglink_sandbox_fetch", { url, method: opts?.method || "GET" });
        const text = "";
        return {
          ok: true,
          status: 200,
          text: async () => text,
          json: async () => ({}),
        } as Response;
      };

      win.document = doc;
      win.top = win;
      win.parent = win;
      win.self = win;
      win.navigator = { userAgent: "Mozilla/5.0", language: "en-US", platform: "Win32" };
      win.atob = (s: any) => Buffer.from(String(s || ""), "base64").toString("binary");
      win.btoa = (s: any) => Buffer.from(String(s || ""), "binary").toString("base64");
      win.setTimeout = immediateTimer;
      win.clearTimeout = () => {};
      win.setInterval = immediateTimer;
      win.clearInterval = () => {};
      win.fetch = fetchStub;
      win.URL = URL;

      const mathForVariant = new Proxy(
        {},
        {
          get(_, prop) {
            if (prop === "random") return () => r;
            if (prop in Math) return (Math as any)[prop];
            const fn = (...args: any[]) => {
              trace?.("hglink_sandbox_math_proxy", { prop, argsCount: args.length });
              return 0;
            };
            (fn as any).floor = fn;
            return fn;
          },
          set(_, prop, value) {
            (Math as any)[prop] = value;
            return true;
          },
        }
      );
      win.Math = mathForVariant;

      const sandbox: any = {
        window: win,
        document: doc,
        URL,
        navigator: win.navigator,
        top: win,
        parent: win,
        self: win,
        globalThis: win,
        console: { log: () => {}, warn: () => {}, error: () => {} },
        setInterval: immediateTimer,
        clearInterval: () => {},
        setTimeout: immediateTimer,
        clearTimeout: () => {},
        atob: win.atob,
        btoa: win.btoa,
        Buffer,
        Math: win.Math,
        fetch: fetchStub,
      };
      win.clearInterval = () => {};
      win.addEventListener = (_: any, cb: any) => {
        try {
          if (typeof cb === "function") cb();
        } catch {
          // ignore
        }
      };
      sandbox.Math = mathForVariant;

      Object.defineProperty(sandbox, "location", {
        get: () => locationObj,
        set: (v: any) => {
          if (v && typeof v === "object" && typeof (v as any).href === "string") setHref((v as any).href);
          else setHref(v);
        },
      });

      try {
        vm.runInNewContext(js, sandbox, { timeout: 1000 });
        try {
          const onload = sandbox?.window?.onload;
          if (typeof onload === "function") onload();
        } catch {
          // ignore
        }

        try {
          const onReady = sandbox?.document?.onreadystatechange;
          if (typeof onReady === "function") onReady();
        } catch {
          // ignore
        }

        await Promise.resolve();
      } catch (e: any) {
        trace?.("hglink_sandbox_error", { r, message: e?.message || String(e) });
      }

      const redirected = String(sandbox?.window?.location?.href || "").trim();
      trace?.("hglink_sandbox_variant", { r, redirected });
      if (!redirected || redirected === hgUrl) continue;
      out.push(redirected);
    }

    const uniq = uniqNonEmpty(out);
    const merged = uniqNonEmpty([...(htmlCandidates || []), ...uniq]);
    trace?.("hglink_redirect_candidates_result", { count: merged.length, sample: merged.slice(0, 3) });
    return merged;
  } catch {
    return null;
  }
}

async function tryDirectByProbe(url: string, deadlineMs?: number, extraHeaders?: Record<string, string>) {
  const controller = new AbortController();
  const max = deadlineMs ? remainingMs(deadlineMs, 5000) : 5000;
  if (max <= 0) return null;
  const timeout = setTimeout(() => controller.abort(), max);
  try {
    const res = await fetch(url, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0",
        Range: "bytes=0-1",
        Accept: "*/*",
        ...(extraHeaders || {}),
      },
    });

    const ct = res.headers.get("content-type") || "";
    const finalUrl = res.url || url;
    if (!(res.status === 200 || res.status === 206)) return null;
    if (isDirectVideoUrl(finalUrl)) return finalUrl;
    if (/video\//i.test(ct) || /(application\/vnd\.apple\.mpegurl|application\/x-mpegurl)/i.test(ct)) {
      return finalUrl;
    }
    return null;
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function tryDirectByHead(url: string, deadlineMs?: number, extraHeaders?: Record<string, string>) {
  try {
    const head = await tryResolve(url, "HEAD", deadlineMs, extraHeaders);
    if (!head.res.ok) return null;
    const ct = head.res.headers.get("content-type") || "";
    const finalUrl = head.finalUrl;
    if (isDirectVideoUrl(finalUrl)) return finalUrl;
    if (/video\//i.test(ct) || /(application\/vnd\.apple\.mpegurl|application\/x-mpegurl)/i.test(ct)) {
      return finalUrl;
    }
    return null;
  } catch {
    return null;
  }
}

async function tryPixoraaFallback(landingUrl: string, deadlineMs: number, extraHeaders?: Record<string, string>) {
  const html = await fetchHtml(landingUrl, deadlineMs, extraHeaders);
  if (!html) return null;

  // Example thumbnail: https://pixoraa.cc/4bd17db3i3rp_t.jpg
  const m = html.match(/https?:\/\/pixoraa\.cc\/([a-zA-Z0-9]+)(?:_t\.(?:jpg|jpeg|png|webp)|\.(?:jpg|jpeg|png|webp)|\b)/i);
  const id = m?.[1] ? String(m[1]).trim() : null;
  if (!id) return null;

  const candidates = [
    `https://pixoraa.cc/${id}.mp4`,
    `https://pixoraa.cc/${id}.m3u8`,
    `https://pixoraa.cc/${id}.webm`,
    `https://pixoraa.cc/${id}.ogg`,
  ];

  for (const c of candidates) {
    if (Date.now() > deadlineMs) return null;
    const ok = (await tryDirectByHead(c, deadlineMs, extraHeaders)) || (await tryDirectByProbe(c, deadlineMs, extraHeaders));
    if (ok) return ok;
  }
  return null;
}

async function tryHglinkIdFallback(hgUrl: string, deadlineMs: number, extraHeaders?: Record<string, string>) {
  try {
    const u = new URL(hgUrl);
    if (!/hglink\.to$/i.test(u.hostname)) return null;
    const id = String(u.pathname || "").replace(/^\//, "").trim();
    if (!id) return null;

    // Commonly hglink.to points to pixoraa-style direct files.
    const candidates = [`https://pixoraa.cc/${id}.m3u8`, `https://pixoraa.cc/${id}.mp4`];
    for (const c of candidates) {
      if (Date.now() > deadlineMs) return null;
      const ok = (await tryDirectByHead(c, deadlineMs, extraHeaders)) || (await tryDirectByProbe(c, deadlineMs, extraHeaders));
      if (ok) return ok;
    }
    return null;
  } catch {
    return null;
  }
}

function extractCandidateUrls(html: string, baseUrl: string) {
  if (!html || typeof html !== "string") return [] as string[];

  const attrs = [
    /<iframe[^>]+src=["']([^"']+)["']/gi,
    /<source[^>]+src=["']([^"']+)["']/gi,
    /<video[^>]+src=["']([^"']+)["']/gi,
    /<a[^>]+href=["']([^"']+)["']/gi,
    /<link[^>]+href=["']([^"']+)["']/gi,
  ];

  const found: string[] = [];
  for (const re of attrs) {
    let m: RegExpExecArray | null;
    while ((m = re.exec(html))) {
      if (m[1]) found.push(m[1]);
    }
  }

  // Also pick up plain URLs in inline JS/JSON (including escaped ones)
  const plain = html.match(/https?:\/\/[^\s"'<>\\]+/gi) || [];
  found.push(...plain);

  const escaped = extractEscapedHttpUrls(html);
  found.push(...escaped);

  const base64 = extractBase64HttpUrls(html);
  found.push(...base64);

  const normalized = uniqNonEmpty(found)
    .map((u) => normalizeUrlText(u));

  const abs = normalized
    .map((u) => absolutizeUrl(u, baseUrl))
    .filter((u): u is string => !!u);

  // Prefer candidates likely to be players or media
  const preferred = abs.filter((u) => /(mp4|m3u8|webm|ogg|player|embed|video|stream)/i.test(u));
  const rest = abs.filter((u) => !preferred.includes(u));
  // Keep this small to avoid long resolution times.
  return [...preferred, ...rest].slice(0, 10);
}

function isDirectVideoUrl(url: string) {
  const u = String(url || "").toLowerCase();
  return /\.(mp4|webm|ogg|m3u8)($|[?#])/i.test(u);
}

async function tryResolve(url: string, method: "HEAD" | "GET", deadlineMs?: number, extraHeaders?: Record<string, string>) {
  const controller = new AbortController();
  const max = deadlineMs ? remainingMs(deadlineMs, 5000) : 5000;
  if (max <= 0) throw makeAbortError("Resolver deadline exceeded");
  const timeout = setTimeout(() => controller.abort(), max);
  try {
    const res = await fetch(url, {
      method,
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0",
        ...(extraHeaders || {}),
      },
    });
    return { finalUrl: res.url || url, res };
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchHtml(url: string, deadlineMs?: number, extraHeaders?: Record<string, string>) {
  const controller = new AbortController();
  const max = deadlineMs ? remainingMs(deadlineMs, 6000) : 6000;
  if (max <= 0) return null;
  const timeout = setTimeout(() => controller.abort(), max);
  try {
    const res = await fetch(url, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        ...(extraHeaders || {}),
      },
    });
    const ct = res.headers.get("content-type") || "";
    if (!ct.includes("text/html")) return null;
    return await res.text();
  } catch {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

async function findDirectMediaFromLanding(startUrl: string, deadlineMs: number, extraHeaders?: Record<string, string>) {
  const visited = new Set<string>();
  const queue: string[] = [startUrl];

  for (let depth = 0; depth < 2; depth++) {
    const nextQueue: string[] = [];
    for (const u of queue) {
      if (Date.now() > deadlineMs) return null;
      try {
        const candidate = String(u || "").trim();
        if (!candidate) continue;
        if (visited.has(candidate)) continue;
        visited.add(candidate);

        if (isDirectVideoUrl(candidate)) {
          const ok =
            (await tryDirectByHead(candidate, deadlineMs, extraHeaders)) ||
            (await tryDirectByProbe(candidate, deadlineMs, extraHeaders));
          if (ok) return ok;
        }

        // Try a HEAD to see if it actually is a media file despite the URL not ending with extension
        const byHead = await tryDirectByHead(candidate, deadlineMs, extraHeaders);
        if (byHead) return byHead;

        // Some hosts block HEAD; use a tiny range probe as a fallback.
        const byProbe = await tryDirectByProbe(candidate, deadlineMs, extraHeaders);
        if (byProbe) return byProbe;

        const html = await fetchHtml(candidate, deadlineMs, extraHeaders);
        if (!html) continue;

        const direct = extractDirectMediaUrl(html);
        if (direct) {
          const abs = absolutizeUrl(direct, candidate);
          const maybe = abs || direct;
          const ok = (await tryDirectByHead(maybe, deadlineMs, extraHeaders)) || (await tryDirectByProbe(maybe, deadlineMs, extraHeaders));
          if (ok) return ok;
        }

        const candidates = extractCandidateUrls(html, candidate);
        nextQueue.push(...candidates);
      } catch {
        // ignore individual candidate errors
      }
    }
    queue.splice(0, queue.length, ...uniqNonEmpty(nextQueue));
  }

  return null;
}

export async function POST(request: NextRequest) {
  try {
    const t0 = Date.now();
    const body = await request.json().catch(() => null);
    const url = String(body?.url || "").trim();
    const isHglink = /^https?:\/\/hglink\.to\//i.test(url);
    const isHgcloud = /^https?:\/\/(?:www\.)?hgcloud\.to\//i.test(url);
    const debug = Boolean(body?.debug);
    const trace: Array<{ t: number; step: string; data?: any }> = [];
    const pushTrace = (step: string, data?: any) => {
      if (!debug) return;
      if (trace.length >= 60) return;
      trace.push({ t: Date.now() - t0, step, ...(data !== undefined ? { data } : {}) });
    };

    console.log("/resolve-url:start", { url });
    pushTrace("start", { url });

    if (!url) {
      return jsonWithCors({ success: false, message: "url is required" }, 400);
    }

    const cacheKey = `${CACHE_VERSION}:${url}`;

    // Cache hit
    const cached = cache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      if (isHglink && !cached.value.directMediaUrl) {
        cache.delete(cacheKey);
      } else {
      console.log("/resolve-url:cache_hit", {
        url,
        resolvedUrl: cached.value.resolvedUrl,
        directMediaUrl: cached.value.directMediaUrl,
        ms: Date.now() - t0,
      });
      pushTrace("cache_hit", { resolvedUrl: cached.value.resolvedUrl, directMediaUrl: cached.value.directMediaUrl });
      return jsonWithCors({ success: true, ...cached.value, ...(debug ? { trace } : {}) });
      }
    } else if (cached) {
      cache.delete(cacheKey);
    }

    let resolvedUrl = url;
    let directMediaUrl: string | null = null;

    // Hard time budget to prevent the resolver from hanging in the browser.
    // Keep this tight so the UI never feels stuck.
    // Give hglink.to a bit more time for JS redirect extraction.
    const deadlineMs = Date.now() + (isHglink || isHgcloud ? 12000 : 8000);
    try {
      const first = await tryResolve(url, "HEAD", deadlineMs);
      resolvedUrl = first.finalUrl;
      pushTrace("head_follow", { finalUrl: resolvedUrl, status: first.res.status });
    } catch (e) {
      if (isAbortError(e)) {
        pushTrace("head_follow_timeout");
      } else {
        pushTrace("head_follow_failed");
      }
    }

  if (isHglink && !directMediaUrl) {
    if (Date.now() > deadlineMs) {
      pushTrace("deadline_exceeded_before_redirect");
    } else {
      try {
        const redirects = await tryResolveHglinkRedirectCandidates(resolvedUrl, deadlineMs, pushTrace);
        if (redirects && redirects.length) {
          console.log("/resolve-url:hglink_redirect_candidates", {
            from: resolvedUrl,
            count: redirects.length,
            to: redirects.slice(0, 3),
          });
          pushTrace("hglink_redirect_candidates", { count: redirects.length, sample: redirects.slice(0, 3) });

          const reserveMs = 2500;
          const stopRedirectAt = Math.max(Date.now(), deadlineMs - reserveMs);
          const base = new URL(url);
          const baseHeaders: Record<string, string> = { Referer: url, Origin: base.origin };

          for (const r of redirects) {
            if (Date.now() > stopRedirectAt) break;
            const perCandidateDeadline = Math.min(deadlineMs, Date.now() + 3000);
            pushTrace("redirect_try", { redirect: r, remainingMs: stopRedirectAt - Date.now() });

            let rOrigin = "";
            try {
              rOrigin = new URL(r).origin;
            } catch {
              rOrigin = "";
            }
            const rHeaders: Record<string, string> = { Referer: r };
            if (rOrigin) rHeaders.Origin = rOrigin;
            const headerSets: Array<Record<string, string> | undefined> = [rHeaders, baseHeaders, undefined];

            const id = extractIdFromPath(r);
            const byId = id ? await tryPixoraaIdCandidates(id, perCandidateDeadline, headerSets) : null;
            if (byId) {
              resolvedUrl = r;
              directMediaUrl = byId;
              pushTrace("pixoraa_id_from_redirect", { redirect: r, id, directMediaUrl });
              break;
            }

            const rHtml = await fetchHtml(r, perCandidateDeadline, rHeaders);
            pushTrace("redirect_html", { redirect: r, ok: Boolean(rHtml), len: rHtml ? rHtml.length : 0 });
            if (rHtml) {
              const pixIds = extractPixoraaIdsFromHtml(rHtml);
              if (pixIds.length) {
                pushTrace("redirect_pixoraa_ids", { redirect: r, count: pixIds.length, sample: pixIds.slice(0, 3) });
              }
              for (const pid of pixIds.slice(0, 3)) {
                const byPid = await tryPixoraaIdCandidates(pid, perCandidateDeadline, headerSets);
                if (byPid) {
                  resolvedUrl = r;
                  directMediaUrl = byPid;
                  pushTrace("pixoraa_id_from_redirect_html", { redirect: r, id: pid, directMediaUrl });
                  break;
                }
              }
              if (directMediaUrl) break;
            }

            const found =
              (await findDirectMediaFromLanding(r, perCandidateDeadline, rHeaders)) ||
              (await tryPixoraaFallback(r, perCandidateDeadline, rHeaders));
            if (found) {
              resolvedUrl = r;
              directMediaUrl = found;
              pushTrace("landing_found_from_redirect", { redirect: r, directMediaUrl });
              break;
            }
          }

          if (!directMediaUrl) {
            pushTrace("redirect_no_media", { count: redirects.length });
          }
        }
      } catch {
        pushTrace("hglink_redirect_candidates_failed");
      }
    }
  }

  if (isHgcloud && !directMediaUrl) {
    if (Date.now() > deadlineMs) {
      pushTrace("deadline_exceeded_before_hgcloud_redirect");
    } else {
      try {
        const redirects = await tryResolveHgcloudRedirectCandidates(resolvedUrl, deadlineMs, pushTrace);
        if (redirects && redirects.length) {
          console.log("/resolve-url:hgcloud_redirect_candidates", {
            from: resolvedUrl,
            count: redirects.length,
            to: redirects.slice(0, 3),
          });
          pushTrace("hgcloud_redirect_candidates", { count: redirects.length, sample: redirects.slice(0, 3) });

          const reserveMs = 2500;
          const stopRedirectAt = Math.max(Date.now(), deadlineMs - reserveMs);
          const base = new URL(url);
          const baseHeaders: Record<string, string> = { Referer: url, Origin: base.origin };

          for (const r of redirects) {
            if (Date.now() > stopRedirectAt) break;
            const perCandidateDeadline = Math.min(deadlineMs, Date.now() + 3500);
            pushTrace("hgcloud_redirect_try", { redirect: r, remainingMs: stopRedirectAt - Date.now() });

            let rOrigin = "";
            try {
              rOrigin = new URL(r).origin;
            } catch {
              rOrigin = "";
            }

            const rHeaders: Record<string, string> = { Referer: r };
            if (rOrigin) rHeaders.Origin = rOrigin;

            // Many hgcloud destinations require the original hgcloud page as Referer/Origin.
            // Try a few realistic header sets.
            const headerSets: Array<Record<string, string> | undefined> = [
              baseHeaders,
              { Referer: url },
              rHeaders,
              { Referer: r },
              undefined,
            ];

            for (const hs of headerSets) {
              if (directMediaUrl) break;
              const found = await findDirectMediaFromLanding(r, perCandidateDeadline, hs);
              if (found) {
                resolvedUrl = r;
                directMediaUrl = found;
                pushTrace("hgcloud_landing_found_from_redirect", { redirect: r, directMediaUrl, headers: hs ? Object.keys(hs) : [] });
                break;
              }
            }
            if (directMediaUrl) break;
          }

          if (!directMediaUrl) {
            pushTrace("hgcloud_redirect_no_media", { count: redirects.length });
          }
        }
      } catch {
        pushTrace("hgcloud_redirect_candidates_failed");
      }
    }
  }

  if (isHglink && !directMediaUrl) {
    const idDeadlineMs = Math.min(deadlineMs, Date.now() + 2500);
    directMediaUrl = await tryHglinkIdFallback(url, idDeadlineMs, { Referer: url, Origin: new URL(url).origin });
    pushTrace("hglink_id_fallback", { directMediaUrl });
  }

  pushTrace("after_id_fallback", { directMediaUrl, remainingMs: deadlineMs - Date.now() });

  if (!directMediaUrl && resolvedUrl) {
    if (isDirectVideoUrl(resolvedUrl)) {
      directMediaUrl = resolvedUrl;
      pushTrace("resolved_is_direct", { directMediaUrl });
    } else {
      try {
        const fromLanding = await findDirectMediaFromLanding(
          resolvedUrl,
          deadlineMs,
          isHglink ? { Referer: url, Origin: new URL(url).origin } : undefined
        );
        if (fromLanding) {
          directMediaUrl = fromLanding;
          pushTrace("landing_found", { directMediaUrl });
        }
      } catch (e) {
        if (isAbortError(e)) {
          pushTrace("deadline_exceeded");
          // return partial data
          const partial = { resolvedUrl, directMediaUrl: null };
          cache.set(cacheKey, { expiresAt: Date.now() + (isHglink ? NEGATIVE_CACHE_TTL_MS : CACHE_TTL_MS), value: partial });
          return jsonWithCors({ success: true, ...partial, message: "Resolver timed out", ...(debug ? { trace } : {}) });
        }
      }
    }
  }

  // Light prune + store
  if (cache.size > 200) {
    for (const [k, v] of cache.entries()) {
      if (v.expiresAt <= Date.now()) cache.delete(k);
    }
  }
  cache.set(cacheKey, {
    expiresAt: Date.now() + (directMediaUrl ? CACHE_TTL_MS : isHglink ? NEGATIVE_CACHE_TTL_MS : CACHE_TTL_MS),
    value: { resolvedUrl, directMediaUrl },
  });

  console.log("/resolve-url:done", {
    url,
    resolvedUrl,
    directMediaUrl,
    ms: Date.now() - t0,
  });

  return jsonWithCors({ success: true, resolvedUrl, directMediaUrl, ...(debug ? { trace } : {}) });
} catch (e: any) {
  console.error("POST /resolve-url:", e);
  return jsonWithCors({ success: false, resolvedUrl: null, directMediaUrl: null, message: "Server error", details: e?.message || String(e) }, 500);
}
}
