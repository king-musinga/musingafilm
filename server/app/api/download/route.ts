import { NextRequest } from "next/server";
import fs from "fs";
import path from "path";
import { Readable } from "stream";
import puppeteer from "puppeteer";

export const runtime = "nodejs";

const CORS_HEADERS: Record<string, string> = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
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

function isDirectDownloadableVideoUrl(url: string) {
  return /\.(mp4|webm|ogg|m3u8|mov|mkv|avi|flv|wmv|3gp|ogv)($|[?#])/i.test(String(url || ""));
}

function safeFilenameFromUrl(url: string) {
  try {
    const u = new URL(url);
    const base = decodeURIComponent(u.pathname.split("/").pop() || "video");
    const cleaned = base.replace(/[^a-zA-Z0-9.\-_]/g, "_");
    return cleaned || "video";
  } catch {
    return "video";
  }
}

async function tryResolveViaResolveUrlApi(inputUrl: string, origin: string, signal: AbortSignal) {
  try {
    const res = await fetch(`${origin}/api/resolve-url`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal,
      body: JSON.stringify({ url: inputUrl }),
    });
    if (!res.ok) return null;
    const data: any = await res.json().catch(() => null);
    const direct = String(data?.directMediaUrl || "").trim();
    if (direct) return direct;
    return null;
  } catch {
    return null;
  }
}

// Extract direct video URLs from hgcloud.to page HTML
function extractHgcloudDirectUrl(html: string): string | null {
  // Look for meta property="og:video" or similar
  const ogVideoMatch = html.match(/<meta[^>]+property=["']og:video["'][^>]+content=["']([^"']+)["']/i);
  if (ogVideoMatch && isDirectDownloadableVideoUrl(ogVideoMatch[1])) {
    return ogVideoMatch[1];
  }

  // Look for source tags in video elements
  const sourceMatch = html.match(/<source[^>]+src=["']([^"']+)["'][^>]*type=["']video\/mp4["']/i);
  if (sourceMatch && isDirectDownloadableVideoUrl(sourceMatch[1])) {
    return sourceMatch[1];
  }

  // Look for script variables like window.url or direct links
  const scriptUrlMatch = html.match(/(?:window\.url|var\s+url|file\s*:\s*["'])([^"']+\.(?:mp4|webm|ogg|mov|mkv|avi|flv|wmv|3gp|ogv))["']/i);
  if (scriptUrlMatch && isDirectDownloadableVideoUrl(scriptUrlMatch[1])) {
    // Ensure it's absolute
    const candidate = scriptUrlMatch[1];
    if (candidate.startsWith("http")) return candidate;
    // Fallback: not safe to guess base
  }

  // Look for any .mp4/.webm/.ogg link in the page
  const anyLinkMatch = html.match(/https?:\/\/[^\s"']+\.(?:mp4|webm|ogg|mov|mkv|avi|flv|wmv|3gp|ogv)(?:\?[^\s"']*)?/gi);
  if (anyLinkMatch) {
    for (const link of anyLinkMatch) {
      if (isDirectDownloadableVideoUrl(link)) return link;
    }
  }

  return null;
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const { videoUrl } = body;
    if (!videoUrl) {
      return new Response(JSON.stringify({ error: "Missing videoUrl in request body" }), {
        status: 400,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }

    const input = String(videoUrl || "").trim();
    if (!input) {
      return new Response(JSON.stringify({ error: "Missing videoUrl in request body" }), {
        status: 400,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }

    // Direct media links: return as-is
    if (isDirectDownloadableVideoUrl(input)) {
      return new Response(JSON.stringify({ url: input }), {
        status: 200,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }

    // Local uploads path: return as-is (frontend can open it)
    if (input.startsWith("/uploads/")) {
      return new Response(JSON.stringify({ url: input }), {
        status: 200,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }

    // Shortlinks / landing pages: use Puppeteer to extract the real .mp4/.m3u8 URL
    let browser: any;
    let page: any;
    let hardTimeout: any;
    try {
      const HARD_TIMEOUT_MS = 20000;
      const controller = new AbortController();
      hardTimeout = setTimeout(() => controller.abort(), HARD_TIMEOUT_MS);

      // If we hit the hard timeout, actively shutdown Chromium to avoid orphaned processes + locked temp profiles on Windows.
      controller.signal.addEventListener("abort", () => {
        try {
          page?.close?.({ runBeforeUnload: false }).catch?.(() => {});
        } catch {
          // ignore
        }
        try {
          browser?.close?.().catch?.(() => {});
        } catch {
          // ignore
        }
        try {
          const proc = browser?.process?.();
          if (proc?.kill) proc.kill("SIGKILL");
        } catch {
          // ignore
        }
      });

      const found = await (async () => {
        browser = await puppeteer.launch({
          headless: true,
          args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
        });

        page = await browser.newPage();
        await page.setUserAgent(
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
        );

        const timeoutMs = 15000;
        const startedAt = Date.now();
        let foundUrl: string | null = null;

        const captureIfDirect = (candidate: string) => {
          const c = String(candidate || "").trim();
          if (!c) return;
          if (!isDirectDownloadableVideoUrl(c)) return;
          foundUrl = c;
        };

        page.on("response", async (response: any) => {
          try {
            if (foundUrl) return;
            const u = response.url();
            if (isDirectDownloadableVideoUrl(u)) {
              foundUrl = u;
              return;
            }
            const ct = String(response.headers?.()?.["content-type"] || "").toLowerCase();
            if (/video\//i.test(ct) || /application\/(vnd\.apple\.mpegurl|x-mpegurl)/i.test(ct)) {
              foundUrl = u;
            }
          } catch {
            // ignore
          }
        });

        try {
          // puppeteer doesn't accept AbortSignal here reliably across versions;
          // we'll enforce cancellation by closing the browser when the controller aborts.
          await page.goto(input, { waitUntil: "domcontentloaded", timeout: timeoutMs });
        } catch {
          // ignore and continue capturing responses briefly
        }

        while (!foundUrl && Date.now() - startedAt < timeoutMs) {
          if (controller.signal.aborted) break;
          try {
            captureIfDirect(page.url());
          } catch {
            // ignore
          }
          await new Promise((r) => setTimeout(r, 250));
        }

        return foundUrl;
      })();

      if (hardTimeout) clearTimeout(hardTimeout);

      if (!found) {
        return new Response(JSON.stringify({ error: "Could not extract video URL" }), {
          status: 400,
          headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
        });
      }

      return new Response(JSON.stringify({ url: found }), {
        status: 200,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    } finally {
      try {
        if (hardTimeout) clearTimeout(hardTimeout);
        // Best-effort cleanup (Windows can throw EBUSY on temp profile lockfile)
        try {
          await page?.close?.({ runBeforeUnload: false });
        } catch {
          // ignore
        }
        try {
          await browser?.close?.();
        } catch {
          // ignore
        }
        // Hard kill as last resort to avoid orphaned Chromium processes
        try {
          const proc = browser?.process?.();
          if (proc?.kill) proc.kill("SIGKILL");
        } catch {
          // ignore
        }
      } catch {
        // ignore
      }
    }
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err?.message || "Invalid request" }), {
      status: 400,
      headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
    });
  }
}

export async function GET(request: NextRequest) {
  const url = request.nextUrl.searchParams.get("url") || "";
  if (!url) {
    return new Response("Missing url", { status: 400, headers: CORS_HEADERS });
  }

  // Local file download: /uploads/...
  if (url.startsWith("/uploads/")) {
    const safeRel = url.replace(/^\/+/, "").replace(/\.\./g, "");
    const uploadsDir = path.join(process.cwd(), "uploads");
    const filePath = path.join(process.cwd(), safeRel);

    if (!filePath.startsWith(uploadsDir)) {
      return new Response("Forbidden", { status: 403, headers: CORS_HEADERS });
    }

    if (!fs.existsSync(filePath)) {
      return new Response("File not found", { status: 404, headers: CORS_HEADERS });
    }

    const stat = fs.statSync(filePath);
    if (!stat.isFile()) {
      return new Response("Not a file", { status: 403, headers: CORS_HEADERS });
    }

    const filename = path.basename(filePath).replace(/[^a-zA-Z0-9.\-_]/g, "_") || "video";
    const nodeStream = fs.createReadStream(filePath);
    const webStream = Readable.toWeb(nodeStream as any) as any;

    return new Response(webStream, {
      status: 200,
      headers: {
        ...CORS_HEADERS,
        "Content-Type": "application/octet-stream",
        "Content-Length": String(stat.size),
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  }

  // External download: allow direct video files, plus select host shortlinks that we can resolve.
  let externalUrl = url;
  let isResolvableHost = false;
  try {
    const u = new URL(url);
    isResolvableHost = /(^|\.)hgcloud\.to$/i.test(u.hostname);
    console.log("GET /api/download isResolvableHost:", isResolvableHost, "for hostname:", u.hostname);
  } catch {
    console.log("GET /api/download failed to parse URL:", url);
  }

  if (!isAllowedUrl(externalUrl) || (!isDirectDownloadableVideoUrl(externalUrl) && !isResolvableHost)) {
    console.error("GET /api/download blocked URL:", externalUrl, { isAllowedUrl: isAllowedUrl(externalUrl), isDirectDownloadableVideoUrl: isDirectDownloadableVideoUrl(externalUrl), isResolvableHost });
    return new Response(
      JSON.stringify({
        error:
          "This URL is not downloadable. Use a direct .mp4/.m3u8/.webm/.ogg link or a local /uploads file.",
      }),
      { status: 400, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } }
    );
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);

  try {
    // If this is a shortlink host, try to resolve to a final direct URL first.
    if (isResolvableHost && !isDirectDownloadableVideoUrl(externalUrl)) {
      const probeHeaders: Record<string, string> = {
        "User-Agent": "Mozilla/5.0",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      };

      // 1) Try HEAD (cheap) to see if it redirects to a direct file
      try {
        console.log("GET /api/download trying HEAD on:", externalUrl);
        const head = await fetch(externalUrl, {
          method: "HEAD",
          redirect: "follow",
          signal: controller.signal,
          headers: probeHeaders,
        });
        const final = head.url || externalUrl;
        console.log("GET /api/download HEAD result:", { status: head.status, ok: head.ok, final });
        if (head.ok && isDirectDownloadableVideoUrl(final)) {
          externalUrl = final;
        }
      } catch (e: any) {
        console.log("GET /api/download HEAD failed:", e?.message || e);
      }

      // 2) If still not direct, do a GET and see where we land.
      if (!isDirectDownloadableVideoUrl(externalUrl)) {
        try {
          console.log("GET /api/download trying GET on:", externalUrl);
          const get = await fetch(externalUrl, {
            method: "GET",
            redirect: "follow",
            signal: controller.signal,
            headers: probeHeaders,
          });
          const final = get.url || externalUrl;
          console.log("GET /api/download GET result:", { status: get.status, ok: get.ok, final });
          if (!get.ok) {
            throw new Error(`Upstream responded ${get.status}`);
          }
          const html = await get.text();

          // Many hgcloud links require JS execution to compute the real destination.
          // Use the existing /api/resolve-url resolver (it emulates the JS redirect logic).
          const resolvedByApi = await tryResolveViaResolveUrlApi(externalUrl, request.nextUrl.origin, controller.signal);
          if (resolvedByApi && isDirectDownloadableVideoUrl(resolvedByApi)) {
            console.log("GET /api/download resolved via /api/resolve-url:", resolvedByApi);
            externalUrl = resolvedByApi;
          } else {
            // Fallback: try to extract direct video URL from HTML.
            const extracted = extractHgcloudDirectUrl(html);
            if (extracted && isDirectDownloadableVideoUrl(extracted)) {
              console.log("GET /api/download extracted direct video URL:", extracted);
              externalUrl = extracted;
            } else {
              console.error(
                "GET /api/download hgcloud.to did not resolve to direct video. Final URL:",
                final,
                "ResolvedByApi:",
                resolvedByApi,
                "Extracted:",
                extracted
              );
              return new Response(
                JSON.stringify({
                  error:
                    "This link host requires a browser (JS) to generate the real download URL. Please paste a direct .mp4/.m3u8 file URL instead of the hgcloud shortlink.",
                }),
                { status: 400, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } }
              );
            }
          }
        } catch (e: any) {
          console.error("GET /api/download hgcloud.to GET failed:", e?.message || e);
          return new Response("Upstream fetch failed", { status: 502, headers: CORS_HEADERS });
        }
      }
    }

    const upstream = await fetch(externalUrl, {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent": "Mozilla/5.0",
        Accept: "*/*",
      },
    });

    const finalUrl = upstream.url || externalUrl;
    if (!upstream.ok) {
      return new Response(`Upstream error: ${upstream.status}`, { status: upstream.status, headers: CORS_HEADERS });
    }

    // Safety: ensure the final URL is a direct video file.
    if (!isDirectDownloadableVideoUrl(finalUrl)) {
      return new Response(
        JSON.stringify({
          error:
            "This URL did not resolve to a direct downloadable media file. Please use a direct .mp4/.m3u8 link or upload the file to /uploads.",
        }),
        { status: 400, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } }
      );
    }

    const filename = safeFilenameFromUrl(finalUrl);

    const headers = new Headers();
    for (const [k, v] of Object.entries(CORS_HEADERS)) headers.set(k, v);
    headers.set("Cache-Control", "no-store");
    headers.set("Content-Disposition", `attachment; filename="${filename}"`);

    const ct = upstream.headers.get("content-type");
    if (ct) headers.set("content-type", ct);
    const cl = upstream.headers.get("content-length");
    if (cl) headers.set("content-length", cl);

    return new Response(upstream.body, { status: 200, headers });
  } catch (e: any) {
    const aborted = e?.name === "AbortError";
    return new Response(aborted ? "Upstream timeout" : "Upstream fetch failed", {
      status: aborted ? 504 : 502,
      headers: CORS_HEADERS,
    });
  } finally {
    clearTimeout(timeout);
  }
}
