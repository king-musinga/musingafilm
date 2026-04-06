import { useState, useRef, useEffect, useMemo } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft, Settings, Maximize, Volume2, Play, Pause, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import apiService, { Movie } from "@/services/api";
import { toast } from "sonner";
import { appendActivityEvent } from "@/lib/activity";
import { usePublicSettings } from "@/hooks/usePublicSettings";
import PrerollAdOverlay from "@/components/ads/PrerollAdOverlay";

const API_BASE_URL = import.meta.env.VITE_API_URL || "http://localhost:4001";
const ALLOW_IFRAME_FALLBACK = String(import.meta.env.VITE_ALLOW_IFRAME_FALLBACK ?? "true").toLowerCase() === "true";

const RESOLVE_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const resolveCache = new Map<string, { expiresAt: number; value: string }>();

type PlaybackMode = "auto" | "internal" | "embed";

function isDirectStreamUrl(u: string) {
  return /\.(mp4|webm|ogg|m3u8)($|\?|#)/i.test(String(u || ""));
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

async function loadScript(src: string) {
  return new Promise<void>((resolve, reject) => {
    if (document.querySelector(`script[src="${src}"]`)) return resolve();
    const s = document.createElement("script");
    s.src = src;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error(`Failed to load ${src}`));
    document.head.appendChild(s);
  });
}

async function loadHlsConstructor(): Promise<any> {
  try {
    const mod: any = await import("hls.js");
    return mod.default || mod;
  } catch {
    await loadScript("https://cdn.jsdelivr.net/npm/hls.js@1.5.13/dist/hls.min.js");
    return (window as any).Hls;
  }
}

async function resolvePlayableUrl(inputUrl: string) {
  try {
    if (!inputUrl) return inputUrl;
    if (isDirectStreamUrl(inputUrl)) return inputUrl;

    const cached = getCachedResolve(inputUrl);
    if (cached) return cached;

    const controller = new AbortController();
    const timeoutMs = ALLOW_IFRAME_FALLBACK ? 4500 : 9000;
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(`${API_BASE_URL}/api/resolve-url`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url: inputUrl }),
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!res.ok) return inputUrl;
    const data: any = await res.json().catch(() => null);
    if (data?.success) {
      if (data.directMediaUrl) {
        const v = String(data.directMediaUrl);
        setCachedResolve(inputUrl, v);
        return v;
      }
      if (data.resolvedUrl) {
        const v = String(data.resolvedUrl);
        if (isDirectStreamUrl(v)) {
          setCachedResolve(inputUrl, v);
          return v;
        }
        return inputUrl;
      }
    }
    return inputUrl;
  } catch {
    return inputUrl;
  }
}

const WatchMovie = () => {
  const { id } = useParams();
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const videoRef = useRef<HTMLVideoElement>(null);
  const hlsRef = useRef<any>(null);
  const lastSavedTime = useRef(0);
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(null);
  const [resolving, setResolving] = useState(false);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [forceIframe, setForceIframe] = useState(false);
  const [playbackMode, setPlaybackMode] = useState<PlaybackMode>(() => {
    try {
      const v = String(localStorage.getItem("watch:playbackMode") || "auto");
      if (v === "internal" || v === "embed" || v === "auto") return v;
      return "auto";
    } catch {
      return "auto";
    }
  });
  const [iframeMaskTopPx, setIframeMaskTopPx] = useState<number>(() => 0);
  const [iframeMaskBottomPx, setIframeMaskBottomPx] = useState<number>(() => 0);

  useEffect(() => {
    try {
      localStorage.setItem("watch:playbackMode", playbackMode);
    } catch {
    }
  }, [playbackMode]);

  const { data: movie, isLoading, error } = useQuery({
    queryKey: ["movie", id],
    queryFn: () => apiService.getMovie(Number(id)),
    enabled: !!id,
  });

  const { data: publicSettings } = usePublicSettings();
  const [showPrerollAd, setShowPrerollAd] = useState(false);

  useEffect(() => {
    if (!movie) return;
    if (!publicSettings?.adsEnabled) return;
    if (!publicSettings?.adVideoUrl) return;

    const freqMin = Number(publicSettings?.adFrequency ?? 0);
    if (!Number.isFinite(freqMin) || freqMin <= 0) return;

    try {
      const key = "ads:lastPrerollAt";
      const last = Number(localStorage.getItem(key) || 0);
      const intervalMs = freqMin * 60 * 1000;
      if (!last || Date.now() - last >= intervalMs) {
        setShowPrerollAd(true);
      }
    } catch {
      setShowPrerollAd(true);
    }
  }, [movie, publicSettings?.adsEnabled, publicSettings?.adVideoUrl, publicSettings?.adFrequency]);

  useEffect(() => {
    if (!id) return;
    appendActivityEvent({
      t: "watch_open",
      movieId: String(id),
      meta: {
        category: movie?.category,
        rating: Number(movie?.rating) || 0,
        year: movie?.year,
      },
    });
  }, [id]);

  // Save watch progress to backend every 10 seconds
  useEffect(() => {
    if (!id || !movie) return;
    const movieId = Number(id);
    let saveInterval: NodeJS.Timeout;

    const saveProgress = async () => {
      if (currentTime > 0 && duration > 0) {
        try {
          await apiService.updateWatchProgress(movieId, Math.floor(currentTime), Math.floor(duration));
          lastSavedTime.current = currentTime;
        } catch (e) {
          console.warn("Failed to save watch progress:", e);
        }
      }
    };

    // Save progress every 10 seconds
    saveInterval = setInterval(saveProgress, 10000);

    // Also save on unmount
    const handleBeforeUnload = () => {
      if (currentTime > 0 && duration > 0) {
        navigator.sendBeacon(
          `${API_BASE_URL}/api/watch-progress`,
          JSON.stringify({
            movieId,
            watchedSeconds: Math.floor(currentTime),
            totalSeconds: Math.floor(duration),
          })
        );
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      clearInterval(saveInterval);
      window.removeEventListener("beforeunload", handleBeforeUnload);
      saveProgress(); // Final save on unmount
    };
  }, [id, movie, currentTime, duration]);

  useEffect(() => {
    if (!id) return;
    const movieId = String(id);
    let lastSentAt = 0;
    const interval = window.setInterval(() => {
      const pct = duration > 0 ? Math.max(0, Math.min(1, currentTime / duration)) : 0;
      const now = Date.now();
      if (now - lastSentAt < 5000) return;
      lastSentAt = now;
      appendActivityEvent({
        t: "watch_progress",
        movieId,
        meta: {
          seconds: currentTime,
          duration,
          pct,
        },
      });
    }, 5000);

    return () => {
      window.clearInterval(interval);
    };
  }, [id, currentTime, duration]);

  // Get video URL (raw from API) and resolve short links (hglink/bitly)
  const rawVideoUrl = useMemo(() => {
    const anyMovie: any = movie as any;
    const candidate =
      (movie as any)?.videoUrl ||
      (movie as any)?.video ||
      anyMovie?.video_url ||
      anyMovie?.videoUrl;

    if (!candidate || String(candidate).trim() === "") return null;
    return apiService.getImageUrl(String(candidate));
  }, [movie]);

  useEffect(() => {
    let active = true;
    if (!rawVideoUrl) {
      setResolvedUrl(null);
      setPlaybackError(null);
      setForceIframe(false);
      return;
    }
    setResolvedUrl(rawVideoUrl);
    setPlaybackError(null);
    setForceIframe(playbackMode === "embed" ? true : false);

    setResolving(true);
    resolvePlayableUrl(rawVideoUrl)
      .then((u) => {
        if (!active) return;
        setResolvedUrl(u);
        const ok = isDirectStreamUrl(u);
        setPlaybackError(!ok && playbackMode === "internal" ? "This link cannot be played internally (no direct stream). Switch to Embed mode." : null);
        if (playbackMode === "embed") {
          setForceIframe(true);
        } else if (playbackMode === "internal") {
          setForceIframe(false);
        } else {
          setForceIframe(ALLOW_IFRAME_FALLBACK && !ok);
        }
      })
      .finally(() => {
        if (!active) return;
        setResolving(false);
      });
    return () => {
      active = false;
    };
  }, [rawVideoUrl, playbackMode]);

  const isDirectMedia = useMemo(
    () => !!resolvedUrl && /\.(mp4|webm|ogg|m3u8|mov|avi|mkv|flv|wmv|3gp|webm|ogv)($|\?|#)/i.test(resolvedUrl),
    [resolvedUrl]
  );

  const proxiedVideoUrl = useMemo(() => {
    if (!resolvedUrl) return null;
    if (!isDirectMedia) return resolvedUrl;
    try {
      const u = new URL(resolvedUrl);
      const api = new URL(API_BASE_URL);
      if (u.origin === api.origin) return resolvedUrl;
    } catch {
      return resolvedUrl;
    }
    return `${API_BASE_URL}/api/media-proxy?url=${encodeURIComponent(resolvedUrl)}`;
  }, [resolvedUrl, isDirectMedia]);

  const isHls = useMemo(() => !!proxiedVideoUrl && /\.m3u8($|\?)/i.test(proxiedVideoUrl), [proxiedVideoUrl]);
  const isMp4 = useMemo(() => !!proxiedVideoUrl && /\.mp4($|\?)/i.test(proxiedVideoUrl), [proxiedVideoUrl]);
  const isDirectVideo = useMemo(
    () => !!proxiedVideoUrl && /\.(mp4|webm|ogg|m3u8|mov|avi|mkv|flv|wmv|3gp|webm|ogv)($|\?|#)/i.test(proxiedVideoUrl),
    [proxiedVideoUrl]
  );

  const playerMode = useMemo<"video" | "iframe">(() => "video", []);

  const iframeSrc = useMemo(() => {
    if (!resolvedUrl) return null;
    return rawVideoUrl || resolvedUrl;
  }, [rawVideoUrl, resolvedUrl]);

  const showIframe = useMemo(() => {
    if (!resolvedUrl) return false;
    if (!ALLOW_IFRAME_FALLBACK) return false;
    if (playbackMode === "embed") return true;
    if (playbackMode === "internal") return false;
    if (forceIframe) return true;
    if (!isDirectMedia) return true;
    return false;
  }, [resolvedUrl, forceIframe, isDirectMedia, playbackMode]);

  const iframeHost = useMemo(() => {
    try {
      return iframeSrc ? new URL(iframeSrc).hostname : "";
    } catch {
      return "";
    }
  }, [iframeSrc]);

  useEffect(() => {
    try {
      if (iframeHost) {
        localStorage.setItem(`watch:iframeMaskTopPx:${iframeHost}`, String(iframeMaskTopPx));
        localStorage.setItem(`watch:iframeMaskBottomPx:${iframeHost}`, String(iframeMaskBottomPx));
      }
      localStorage.setItem("watch:iframeMaskTopPx", String(iframeMaskTopPx));
      localStorage.setItem("watch:iframeMaskBottomPx", String(iframeMaskBottomPx));
    } catch {
    }
  }, [iframeMaskTopPx, iframeMaskBottomPx, iframeHost]);

  useEffect(() => {
    if (!iframeSrc) return;
    const MAX = 520;
    const clamp = (n: number) => Math.min(Math.max(0, n), MAX);

    const shouldAutoMaskHost = (src: string) => {
      try {
        const u = new URL(src);
        const h = u.hostname.toLowerCase();
        if (h.endsWith("youtube.com") || h.endsWith("youtu.be")) return false;
        if (h.endsWith("vimeo.com") || h.endsWith("player.vimeo.com")) return false;
        if (h.endsWith("archive.org")) return false;
        if (h.endsWith("drive.google.com")) return false;
        if (h.endsWith("onedrive.live.com")) return false;
        if (h.endsWith("dropbox.com")) return false;
        return /(hglink\.to|haxloppd\.com|cavanhabg\.com|dumbalag\.com|uasopt\.com|oshakurfilms\.com)$/i.test(h);
      } catch {
        return false;
      }
    };

    const tryReadNum = (k: string) => {
      try {
        const n = Number(localStorage.getItem(k));
        if (Number.isFinite(n) && n >= 0) return clamp(n);
        return null;
      } catch {
        return null;
      }
    };

    const isOshakur = !!iframeHost && iframeHost.includes("oshakurfilms.com");
    const isHglink = /(^|\.)hglink\.to$/i.test(iframeHost || "");

    // Clear saved values for oshakurfilms.com to force new auto-mask values
    if (isOshakur) {
      try {
        localStorage.removeItem(`watch:iframeMaskTopPx:${iframeHost}`);
        localStorage.removeItem(`watch:iframeMaskBottomPx:${iframeHost}`);
      } catch {}
    }

    // Clear saved values for hglink.to so updated defaults can hide the top navbar
    if (isHglink) {
      try {
        localStorage.removeItem(`watch:iframeMaskTopPx:${iframeHost}`);
        localStorage.removeItem(`watch:iframeMaskBottomPx:${iframeHost}`);
      } catch {}
    }

    // Read saved values AFTER clearing. For oshakurfilms.com, always prefer auto-mask.
    const topPerHost = !isOshakur && iframeHost ? tryReadNum(`watch:iframeMaskTopPx:${iframeHost}`) : null;
    const bottomPerHost = !isOshakur && iframeHost ? tryReadNum(`watch:iframeMaskBottomPx:${iframeHost}`) : null;
    
    if (topPerHost !== null || bottomPerHost !== null) {
      if (topPerHost !== null) setIframeMaskTopPx(topPerHost);
      if (bottomPerHost !== null) setIframeMaskBottomPx(bottomPerHost);
      return;
    }

    const legacyPerHost = iframeHost ? tryReadNum(`watch:iframeMaskPx:${iframeHost}`) : null;
    if (legacyPerHost !== null) {
      setIframeMaskTopPx(legacyPerHost);
      setIframeMaskBottomPx(0);
      return;
    }

    if (!isOshakur) {
      const topGlobal = tryReadNum("watch:iframeMaskTopPx");
      const bottomGlobal = tryReadNum("watch:iframeMaskBottomPx");
      if (topGlobal !== null || bottomGlobal !== null) {
        if (topGlobal !== null) setIframeMaskTopPx(topGlobal);
        if (bottomGlobal !== null) setIframeMaskBottomPx(bottomGlobal);
        return;
      }

      const legacyGlobal = tryReadNum("watch:iframeMaskPx");
      if (legacyGlobal !== null && legacyGlobal > 0) {
        setIframeMaskTopPx(legacyGlobal);
        setIframeMaskBottomPx(0);
        return;
      }
    }

    if (shouldAutoMaskHost(iframeSrc)) {
      if (iframeHost.includes("oshakurfilms.com")) {
        const isMobile = typeof window !== "undefined" && window.innerWidth < 768;
        setIframeMaskTopPx(isMobile ? 360 : 220);
        setIframeMaskBottomPx(isMobile ? 260 : 220);
      } else if (/(^|\.)hglink\.to$/i.test(iframeHost || "")) {
        setIframeMaskTopPx(160);
        setIframeMaskBottomPx(200);
      } else {
        setIframeMaskTopPx(120);
        setIframeMaskBottomPx(120);
      }
    }
  }, [iframeSrc, iframeHost]);

  // Video control functions
  const togglePlay = () => {
    if (videoRef.current) {
      if (isPlaying) {
        videoRef.current.pause();
      } else {
        try {
          const p = videoRef.current.play();
          if (p && typeof (p as any).catch === "function") {
            (p as any).catch((err: any) => {
              // Happens when play() is quickly interrupted by pause() or a src change
              if (err?.name === "AbortError") return;
            });
          }
        } catch {
          // ignore
        }
      }
    }
  };

  const handleTimeUpdate = () => {
    if (videoRef.current) {
      setCurrentTime(videoRef.current.currentTime);
    }
  };

  const handleLoadedMetadata = () => {
    if (videoRef.current) {
      setDuration(videoRef.current.duration);
    }
  };

  // Setup HLS when needed
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (!proxiedVideoUrl) return;
    if (playerMode !== "video") return;
    if (!isHls) {
      try {
        hlsRef.current?.destroy?.();
      } catch {}
      hlsRef.current = null;
      return;
    }

    let cancelled = false;
    (async () => {
      try {
        const Hls = await loadHlsConstructor();
        if (cancelled) return;
        if (!Hls || !Hls.isSupported || !Hls.isSupported()) {
          video.src = proxiedVideoUrl;
          return;
        }
        try {
          hlsRef.current?.destroy?.();
        } catch {}
        const hls = new Hls({ enableWorker: true });
        hlsRef.current = hls;
        hls.attachMedia(video);
        hls.on(Hls.Events.MEDIA_ATTACHED, () => {
          hls.loadSource(proxiedVideoUrl);
        });
        hls.on(Hls.Events.ERROR, (_e: any, data: any) => {
          if (!data?.fatal) return;
          if (playbackMode === "auto" && ALLOW_IFRAME_FALLBACK && iframeSrc) {
            setPlaybackError(null);
            setForceIframe(true);
            setPlaybackMode("embed");
            try { hls.destroy(); } catch {}
            return;
          }
        });
      } catch {
        video.src = proxiedVideoUrl;
      }
    })();

    return () => {
      cancelled = true;
      try {
        hlsRef.current?.destroy?.();
      } catch {}
      hlsRef.current = null;
    };
  }, [proxiedVideoUrl, isHls, playerMode, playbackMode, iframeSrc]);

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = Number(e.target.value);
    if (videoRef.current) {
      videoRef.current.currentTime = time;
      setCurrentTime(time);
    }
  };

  const handleDownload = async () => {
    const videoUrl = proxiedVideoUrl || rawVideoUrl;
    if (!videoUrl) {
      toast.error("No video available to download.");
      return;
    }
    try {
      toast.info("Preparing download...");
      const res = await fetch("/api/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ videoUrl }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error || "Download failed");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${movie?.title || "video"}.mp4`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("Download started!");
    } catch (err: any) {
      toast.error(err?.message || "Download failed");
    }
  };

  const formatTime = (time: number) => {
    const minutes = Math.floor(time / 60);
    const seconds = Math.floor(time % 60);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  if (error) {
    console.error("Failed to fetch movie:", error);
  }

  if (!movie) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-4">Movie not found</h1>
          <Link to="/">
            <Button>Back to Home</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="h-[100dvh] bg-background overflow-hidden">
      {/* Back Button */}
      <div className="fixed top-4 left-4 z-50">
        <Link to={`/movie/${id}`}>
          <Button variant="ghost" className="bg-black/50 backdrop-blur-sm hover:bg-black/70">
            <ArrowLeft className="h-5 w-5 mr-2" />
            Back
          </Button>
        </Link>
      </div>

      {/* Video Player Section */}
      <div className="relative w-full h-[100dvh] bg-black">
        {showPrerollAd && publicSettings?.adsEnabled && publicSettings?.adVideoUrl ? (
          <PrerollAdOverlay
            videoUrl={String(publicSettings.adVideoUrl)}
            onDone={() => {
              try {
                localStorage.setItem("ads:lastPrerollAt", String(Date.now()));
              } catch {}
              setShowPrerollAd(false);
            }}
          />
        ) : null}
        <div className="absolute inset-0">
          <div className="absolute top-4 right-4 z-50 flex items-center gap-2">
            <Button
              size="sm"
              variant={playbackMode === "auto" ? "secondary" : "outline"}
              onClick={() => setPlaybackMode("auto")}
            >Auto</Button>
            <Button
              size="sm"
              variant={playbackMode === "internal" ? "secondary" : "outline"}
              onClick={() => {
                setPlaybackMode("internal");
                setForceIframe(false);
              }}
            >Internal</Button>
            <Button
              size="sm"
              variant={playbackMode === "embed" ? "secondary" : "outline"}
              onClick={() => setPlaybackMode("embed")}
              disabled={!ALLOW_IFRAME_FALLBACK}
            >Embed</Button>
          </div>
          {resolving && !resolvedUrl ? (
            <div className="w-full h-full flex items-center justify-center text-gray-400">Resolving video link...</div>
          ) : playbackError ? (
            <div className="w-full h-full flex items-center justify-center text-gray-300 px-6 text-center">
              <div className="max-w-xl">
                <div className="text-lg font-semibold mb-2">This link can’t be played inside the site</div>
                <div className="text-sm text-muted-foreground mb-4">{playbackError}</div>
                <div className="flex items-center justify-center gap-3">
                  <Button variant="outline" onClick={() => {
                    setPlaybackError(null);
                    setForceIframe(false);
                  }}>Retry</Button>
                  <Button
                    variant="secondary"
                    onClick={() => setPlaybackMode("embed")}
                    disabled={!ALLOW_IFRAME_FALLBACK}
                  >Use Embed</Button>
                </div>
              </div>
            </div>
          ) : showIframe && iframeSrc ? (
            <div className="w-full h-full bg-black relative overflow-hidden">
              <iframe
                src={iframeSrc}
                className="absolute"
                frameBorder="0"
                scrolling="no"
                allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
                referrerPolicy="no-referrer"
                sandbox="allow-scripts allow-forms allow-same-origin allow-presentation"
                allowFullScreen
                style={{
                  top: -iframeMaskTopPx,
                  left: 0,
                  width: "100%",
                  height: `calc(100% + ${iframeMaskTopPx + iframeMaskBottomPx}px)`,
                }}
              />
              {iframeMaskTopPx > 0 && (
                <div
                  className="absolute top-0 left-0 right-0 bg-black pointer-events-none z-50"
                  style={{ height: `${iframeMaskTopPx}px` }}
                />
              )}
              {iframeMaskBottomPx > 0 && (
                <div
                  className="absolute bottom-0 left-0 right-0 bg-black pointer-events-none z-50"
                  style={{ height: `${iframeMaskBottomPx}px` }}
                />
              )}
            </div>
          ) : proxiedVideoUrl && isDirectMedia ? (
            <video
              ref={videoRef}
              className="w-full h-full object-cover"
              onTimeUpdate={handleTimeUpdate}
              onLoadedMetadata={handleLoadedMetadata}
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              controls={false}
              preload="metadata"
              onError={() => {
                setPlaybackError("Video failed to load. This host may block streaming. Try another direct link (.mp4/.m3u8).");
              }}
            >
              <source src={isHls ? undefined : proxiedVideoUrl} type={isHls ? "application/x-mpegURL" : "video/mp4"} />
              Your browser does not support the video tag.
            </video>
          ) : proxiedVideoUrl ? (
            <div className="w-full h-full flex items-center justify-center text-gray-300 px-6 text-center">
              <div className="max-w-xl">
                <div className="text-lg font-semibold mb-2">No direct stream available</div>
                <div className="text-sm text-muted-foreground mb-4">Switch to Embed mode to play this host.</div>
                <div className="flex items-center justify-center gap-3">
                  <Button
                    variant="secondary"
                    onClick={() => setPlaybackMode("embed")}
                    disabled={!ALLOW_IFRAME_FALLBACK}
                  >Use Embed</Button>
                  <Button variant="outline" onClick={() => setForceIframe(false)}>Retry</Button>
                </div>
              </div>
            </div>
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-cinema-dark to-cinema-black flex items-center justify-center">
              <div className="text-center">
                <p className="text-gray-400">No video available</p>
              </div>
            </div>
          )}

          {/* Video Controls Overlay */}
          {!showIframe && !resolving && !playbackError && proxiedVideoUrl && (
            <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-6">
              <div className="container mx-auto">
                {/* Progress Bar */}
                <div className="mb-4">
                  <input
                    type="range"
                    min="0"
                    max={duration || 0}
                    value={currentTime}
                    onChange={handleSeek}
                    className="w-full h-1 bg-gray-700 rounded-lg appearance-none cursor-pointer slider"
                    style={{
                      background: `linear-gradient(to right, #3B82F6 0%, #3B82F6 ${(currentTime / duration) * 100}%, #374151 ${(currentTime / duration) * 100}%, #374151 100%)`
                    }}
                  />
                </div>

                {/* Controls */}
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-4">
                    <Button size="icon" variant="ghost" onClick={togglePlay}>
                      {isPlaying ? <Pause className="h-6 w-6" /> : <Play className="h-6 w-6" />}
                    </Button>
                    <span className="text-sm text-gray-300">
                      {formatTime(currentTime)} / {formatTime(duration)}
                    </span>
                  </div>

                  <div className="flex items-center space-x-4">
                    <Button size="icon" variant="ghost" onClick={handleDownload} title="Download">
                      <Download className="h-6 w-6" />
                    </Button>
                    <Button size="icon" variant="ghost">
                      <Volume2 className="h-6 w-6" />
                    </Button>
                    <Button size="icon" variant="ghost">
                      <Maximize className="h-6 w-6" />
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default WatchMovie;
