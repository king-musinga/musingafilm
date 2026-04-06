export function isDirectVideoUrl(url) {
  if (!url || typeof url !== "string") return false;
  const u = url.trim().toLowerCase();
  return (
    /\.mp4($|[?#])/.test(u) ||
    /\.webm($|[?#])/.test(u) ||
    /\.ogg($|[?#])/.test(u) ||
    /\.m3u8($|[?#])/.test(u)
  );
}

export const SHORTENER_HOSTS = [
  "hglink.to",
  "bit.ly",
  "tinyurl.com",
  "short.link",
];

export function isShortLink(url) {
  try {
    const u = new URL(String(url));
    return SHORTENER_HOSTS.some((h) => u.hostname.includes(h));
  } catch {
    return false;
  }
}

export async function resolveShortUrl(url, opts = {}) {
  const timeoutMs = Number(opts.timeoutMs || 8000);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    try {
      const u = new URL(String(url));
      if (u.hostname.includes("hglink.to")) {
        const id = String(u.pathname || "").replace(/^\//, "").trim();
        if (id) {
          const candidates = [`https://pixoraa.cc/${id}.m3u8`, `https://pixoraa.cc/${id}.mp4`];
          for (const c of candidates) {
            try {
              const head = await fetch(c, {
                method: "HEAD",
                redirect: "follow",
                signal: controller.signal,
                headers: { "User-Agent": "Mozilla/5.0" },
              });
              const ct = head.headers.get("content-type") || "";
              const finalUrl = head.url || c;
              if (isDirectVideoUrl(finalUrl) || /video\//i.test(ct) || /(application\/vnd\.apple\.mpegurl|application\/x-mpegurl)/i.test(ct)) {
                return finalUrl;
              }
            } catch {
              try {
                const probe = await fetch(c, {
                  method: "GET",
                  redirect: "follow",
                  signal: controller.signal,
                  headers: {
                    "User-Agent": "Mozilla/5.0",
                    Range: "bytes=0-1",
                    Accept: "*/*",
                  },
                });
                const ct = probe.headers.get("content-type") || "";
                const finalUrl = probe.url || c;
                if (isDirectVideoUrl(finalUrl) || /video\//i.test(ct) || /(application\/vnd\.apple\.mpegurl|application\/x-mpegurl)/i.test(ct)) {
                  return finalUrl;
                }
              } catch {
                // ignore
              }
            }
          }
        }
      }
    } catch {
      // ignore
    }

    // Try HEAD first (fast, avoids downloading content)
    try {
      const res = await fetch(url, {
        method: "HEAD",
        redirect: "follow",
        signal: controller.signal,
        headers: {
          "User-Agent": "Mozilla/5.0",
        },
      });
      return res.url || url;
    } catch {
      const res = await fetch(url, {
        method: "GET",
        redirect: "follow",
        signal: controller.signal,
        headers: {
          "User-Agent": "Mozilla/5.0",
        },
      });
      return res.url || url;
    }
  } finally {
    clearTimeout(timeout);
  }
}

export function convertToEmbedUrl(url) {
  if (!url || typeof url !== "string") {
    return null;
  }

  const trimmed = url.trim();

  if (isDirectVideoUrl(trimmed)) {
    return trimmed;
  }

  // If it's already an embed URL, return as-is
  if (trimmed.includes("/embed/") || trimmed.includes("player.vimeo.com") || trimmed.includes("archive.org/embed")) {
    return trimmed;
  }

  // Handle hglink.to and other shorteners - treat as direct video URLs
  if (trimmed.includes("hglink.to") || trimmed.includes("bit.ly") || trimmed.includes("tinyurl.com") || trimmed.includes("short.link")) {
    return trimmed;
  }

  // Google Drive (convert to direct download)
  try {
    const u = new URL(trimmed);
    if (u.hostname.includes("drive.google.com")) {
      // Patterns:
      // - https://drive.google.com/file/d/<id>/view
      // - https://drive.google.com/open?id=<id>
      // - https://drive.google.com/uc?id=<id>&export=download
      let id = u.searchParams.get("id");
      const m = u.pathname.match(/\/file\/d\/([^\/]+)/);
      if (!id && m) id = m[1];
      if (id) {
        return `https://drive.google.com/uc?export=download&id=${id}`;
      }
    }

    // Dropbox (force direct download)
    if (u.hostname.includes("dropbox.com")) {
      u.searchParams.set("dl", "1");
      return u.toString();
    }

    // OneDrive (attempt to force download)
    if (u.hostname.includes("onedrive.live.com")) {
      u.searchParams.set("download", "1");
      return u.toString();
    }
  } catch {
    // ignore
  }

  // YouTube
  const youtubePatterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    /youtube\.com\/.*[?&]v=([a-zA-Z0-9_-]{11})/,
  ];
  for (const pattern of youtubePatterns) {
    const match = trimmed.match(pattern);
    if (match) return `https://www.youtube.com/embed/${match[1]}`;
  }

  // Vimeo
  const vimeoPatterns = [/vimeo\.com\/(\d+)/, /player\.vimeo\.com\/video\/(\d+)/];
  for (const pattern of vimeoPatterns) {
    const match = trimmed.match(pattern);
    if (match) return `https://player.vimeo.com/video/${match[1]}`;
  }

  // Internet Archive
  const archivePatterns = [/archive\.org\/details\/([^\/\?]+)/, /archive\.org\/embed\/([^\/\?]+)/];
  for (const pattern of archivePatterns) {
    const match = trimmed.match(pattern);
    if (match) return `https://archive.org/embed/${match[1]}`;
  }

  return trimmed;
}

export function validateVideoUrl(url) {
  if (!url || typeof url !== "string") {
    return { isValid: false, error: "URL is required" };
  }

  const trimmedUrl = url.trim();

  try {
    new URL(trimmedUrl);
  } catch {
    return { isValid: false, error: "Invalid URL format" };
  }

  if (isDirectVideoUrl(trimmedUrl)) {
    return { isValid: true, embedUrl: trimmedUrl };
  }

  const urlObj = new URL(trimmedUrl);
  const supportedDomains = [
    "youtube.com", "youtu.be", "vimeo.com", "archive.org",
    "hglink.to", "bit.ly", "tinyurl.com", "short.link",
    "hgcloud.to",
    "drive.google.com", "dropbox.com", "onedrive.live.com"
  ];
  const isSupported = supportedDomains.some((d) => urlObj.hostname.includes(d));

  if (!isSupported) {
    return {
      isValid: false,
      error: "Unsupported link. Use YouTube/Vimeo/Internet Archive, direct video URLs, or short links like hglink.to",
    };
  }

  return { isValid: true, embedUrl: convertToEmbedUrl(trimmedUrl) };
}

export function getVideoType(url) {
  if (!url || typeof url !== "string") return "local";
  const u = url.trim();
  if (isDirectVideoUrl(u)) return "embed";
  const embedPatterns = [
    /youtube\.com\/embed\//,
    /player\.vimeo\.com\/video\//,
    /archive\.org\/embed\//,
  ];
  const platformPatterns = [/youtube\.com/, /youtu\.be/, /vimeo\.com/, /archive\.org/];
  return embedPatterns.some((p) => p.test(u)) || platformPatterns.some((p) => p.test(u)) ? "embed" : "local";
}

export function extractVideoId(url) {
  if (!url || typeof url !== "string") return null;
  const u = url.trim();

  const youtubeMatch = u.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/);
  if (youtubeMatch) return youtubeMatch[1];

  const vimeoMatch = u.match(/vimeo\.com\/(\d+)/);
  if (vimeoMatch) return vimeoMatch[1];

  const archiveMatch = u.match(/archive\.org\/(?:details|embed)\/([^\/\?]+)/);
  if (archiveMatch) return archiveMatch[1];

  return null;
}
