import { API_BASE } from '@/config/api';

const ALLOW_IFRAME_FALLBACK = String(import.meta.env.VITE_ALLOW_IFRAME_FALLBACK ?? "true").toLowerCase() === "true";

const RESOLVE_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const resolveCache = new Map<string, { expiresAt: number; value: string }>();

function isDirectStreamUrl(u: string) {
  return /\.(mp4|webm|ogg|m3u8)($|\?|#)/i.test(String(u || ""));
}

function isHardHost(u: string) {
  try {
    const host = new URL(String(u || "")).hostname;
    return /(hglink\.to|haxloppd\.com|cavanhabg\.com|dumbalag\.com|uasopt\.com)/i.test(host);
  } catch {
    return false;
  }
}

function getCachedResolve(inputUrl: string) {
  const mem = resolveCache.get(inputUrl);
  if (mem && mem.expiresAt > Date.now()) {
    if (isDirectStreamUrl(mem.value)) return mem.value;
    resolveCache.delete(inputUrl);
  }
  if (mem) resolveCache.delete(inputUrl);

  try {
    const raw = localStorage.getItem(`resolveCache:v2:${inputUrl}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.value || !parsed?.expiresAt) return null;
    if (Number(parsed.expiresAt) <= Date.now()) return null;
    const value = String(parsed.value);
    if (!isDirectStreamUrl(value)) {
      try { localStorage.removeItem(`resolveCache:v2:${inputUrl}`); } catch {}
      return null;
    }
    resolveCache.set(inputUrl, { value, expiresAt: Number(parsed.expiresAt) });
    return value;
  } catch {
    return null;
  }
}

function setCachedResolve(inputUrl: string, value: string) {
  const entry = { value, expiresAt: Date.now() + RESOLVE_CACHE_TTL_MS };
  resolveCache.set(inputUrl, entry);
  try {
    localStorage.setItem(`resolveCache:v2:${inputUrl}`, JSON.stringify(entry));
  } catch {}
}

export async function resolveShortUrl(shortUrl: string): Promise<string> {
  try {
    if (!shortUrl) return shortUrl;
    if (isDirectStreamUrl(shortUrl)) return shortUrl;

    const cached = getCachedResolve(shortUrl);
    if (cached) return cached;

    const controller = new AbortController();
    const timeoutMs = ALLOW_IFRAME_FALLBACK ? 4500 : isHardHost(shortUrl) ? 3500 : 9000;
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    const response = await fetch(`${API_BASE}/resolve-url`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ url: shortUrl }),
      signal: controller.signal,
    });
    clearTimeout(timeout);
    
    if (!response.ok) {
      throw new Error('Failed to resolve URL');
    }
    
    const data = await response.json();
    
    if (data.success) {
      if (data.directMediaUrl) {
        const v = String(data.directMediaUrl);
        setCachedResolve(shortUrl, v);
        return v;
      }
      if (data.resolvedUrl) {
        const v = String(data.resolvedUrl);
        if (isDirectStreamUrl(v)) {
          setCachedResolve(shortUrl, v);
          return v;
        }
        return shortUrl;
      }
    }
    
    return shortUrl;
  } catch (error) {
    console.error('Error resolving short URL:', error);
    return shortUrl;
  }
}

export async function getVideoMetadata(url: string) {
  try {
    const resolvedUrl = await resolveShortUrl(url);
    
    // Create a video element to get metadata
    return new Promise((resolve, reject) => {
      const video = document.createElement('video');
      video.preload = 'metadata';
      
      video.addEventListener('loadedmetadata', () => {
        const metadata = {
          duration: video.duration,
          width: video.videoWidth,
          height: video.videoHeight,
          resolvedUrl: resolvedUrl
        };
        resolve(metadata);
      });
      
      video.addEventListener('error', () => {
        reject(new Error('Failed to load video metadata'));
      });
      
      video.src = resolvedUrl;
    });
  } catch (error) {
    console.error('Error getting video metadata:', error);
    return null;
  }
}
