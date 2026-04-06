import { useState, useRef, useEffect, useMemo } from "react";
import { useParams, Link } from "react-router-dom";
import { ArrowLeft, Download, Gauge, PictureInPicture2, RectangleHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { API_BASE } from "@/config/api";
import { toast } from "sonner";
import { resolveShortUrl } from "@/utils/videoResolver";
import { convertSharingUrl } from "@/utils/smartUrlProcessor";

const ALLOW_IFRAME_FALLBACK = String(import.meta.env.VITE_ALLOW_IFRAME_FALLBACK ?? "true").toLowerCase() === "true";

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

interface Movie {
  id: number;
  title: string;
  category?: string | null;
  year?: number | null;
  rating?: number | null;
  posterUrl?: string | null;
  videoUrl?: string | null;
  videoType?: string | null;
}

type PlaybackMode = "auto" | "internal" | "embed";

const WatchMovie = () => {
  const { id } = useParams();
  const [movie, setMovie] = useState<Movie | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [resolvedVideoUrl, setResolvedVideoUrl] = useState<string | null>(null);
  const [resolvingUrl, setResolvingUrl] = useState(false);
  const [blockedEmbed, setBlockedEmbed] = useState(false);
  const [forceIframe, setForceIframe] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<any>(null);
  const [levels, setLevels] = useState<{ index: number; height?: number; bitrate?: number }[]>([]);
  const [currentLevel, setCurrentLevel] = useState<number | "auto">("auto");
  const [copied, setCopied] = useState(false);
  const [theaterMode, setTheaterMode] = useState(false);
  const [showSpeedMenu, setShowSpeedMenu] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<number>(() => {
    try {
      const v = Number(localStorage.getItem("watch:playbackRate") ?? "1");
      if (!Number.isFinite(v)) return 1;
      return Math.min(4, Math.max(0.25, v));
    } catch {
      return 1;
    }
  });
  const [volume, setVolume] = useState<number>(() => {
    try {
      const v = Number(localStorage.getItem("watch:volume") ?? "1");
      if (!Number.isFinite(v)) return 1;
      return Math.min(1, Math.max(0, v));
    } catch {
      return 1;
    }
  });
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
  const didInitIframeMaskRef = useRef(false);
  const playViewSentRef = useRef(false);

  useEffect(() => {
    playViewSentRef.current = false;
  }, [id]);

  const recordPlayViewOnce = () => {
    if (!id || playViewSentRef.current) return;
    playViewSentRef.current = true;
    const token = localStorage.getItem("authToken");
    void fetch(`${API_BASE}/movies/${id}/view`, {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: "{}",
    }).catch(() => {});
  };

  useEffect(() => {
    try {
      localStorage.setItem("watch:playbackMode", playbackMode);
    } catch {
    }
  }, [playbackMode]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`${API_BASE}/movies/${id}`)
      .then(async (r) => {
        if (!r.ok) throw new Error("Failed to load movie");
        return r.json();
      })
      .then(async (data) => {
        if (!active) return;
        setMovie(data);
        setError(null);
        setForceIframe(false);

        const rawVideoUrl =
          (typeof data?.videoUrl === "string" ? data.videoUrl : null) ||
          (typeof data?.video_url === "string" ? data.video_url : null) ||
          null;

        if (!rawVideoUrl) {
          setResolvedVideoUrl(null);
          return;
        }

        const shouldTryResolve =
          rawVideoUrl.includes("hglink.to") ||
          rawVideoUrl.includes("bit.ly") ||
          rawVideoUrl.includes("tinyurl.com") ||
          rawVideoUrl.includes("short.link") ||
          rawVideoUrl.includes("hgcloud.to");

        if (shouldTryResolve) {
          setResolvingUrl(true);
          try {
            const resolved = await resolveShortUrl(rawVideoUrl);
            setResolvedVideoUrl(resolved);
          } catch (err) {
            console.error("Failed to resolve URL:", err);
            setResolvedVideoUrl(rawVideoUrl);
          } finally {
            setResolvingUrl(false);
          }
        } else {
          setResolvedVideoUrl(rawVideoUrl);
        }
      })
      .catch((e) => {
        if (!active) return;
        setError(e.message || "Error");
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [id]);


  const fullPoster = useMemo(() => {
    if (!movie?.posterUrl) return undefined;
    return movie.posterUrl.startsWith("/uploads") ? `${API_BASE}${movie.posterUrl}` : movie.posterUrl;
  }, [movie]);

  const fullVideo = useMemo(() => {
    if (!resolvedVideoUrl) return undefined;
    return resolvedVideoUrl.startsWith("/uploads") ? `${API_BASE}${resolvedVideoUrl}` : resolvedVideoUrl;
  }, [resolvedVideoUrl]);

  const proxiedVideo = useMemo(() => {
    if (!fullVideo) return undefined;
    
    // Check if it's an uploaded file from our server
    const isUploaded = fullVideo.includes('/uploads/') && fullVideo.startsWith(API_BASE);
    
    // Only proxy external direct media urls to avoid CORS/range issues.
    // For uploaded files, use them directly since they're on our domain.
    const isDirect = /\.(mp4|webm|ogg|m3u8|mov|avi|mkv|flv|wmv|3gp|webm|ogv)($|\?|#)/i.test(fullVideo);
    
    if (!isDirect) return fullVideo;
    
    // Don't proxy our own uploaded files
    if (isUploaded) return fullVideo;
    
    try {
      const u = new URL(fullVideo);
      const api = new URL(API_BASE);
      if (u.origin === api.origin) return fullVideo;
    } catch {
      return fullVideo;
    }
    return `${API_BASE}/api/media-proxy?url=${encodeURIComponent(fullVideo)}`;
  }, [fullVideo]);

  useEffect(() => {
    if (!ALLOW_IFRAME_FALLBACK) return;
    if (!movie) return;
    if (playbackMode === "embed") return;

    const rawVideoUrl =
      (typeof (movie as any)?.videoUrl === "string" ? (movie as any).videoUrl : null) ||
      (typeof (movie as any)?.video_url === "string" ? (movie as any).video_url : null) ||
      null;

    if (!rawVideoUrl) return;

    const isDirect =
      !!proxiedVideo &&
      /\.(mp4|webm|ogg|m3u8|mov|avi|mkv|flv|wmv|3gp|webm|ogv)($|\?|#)/i.test(proxiedVideo);

    if (!isDirect) {
      setPlaybackMode("embed");
      setForceIframe(true);
    }
  }, [movie, proxiedVideo, playbackMode]);

  // Video type detection - depends on proxiedVideo
  const isHls = useMemo(() => !!proxiedVideo && /\.m3u8($|\?)/i.test(proxiedVideo), [proxiedVideo]);
  const isMp4 = useMemo(() => !!proxiedVideo && /\.mp4($|\?)/i.test(proxiedVideo), [proxiedVideo]);
  const isDirectVideo = useMemo(
    () => !!proxiedVideo && /\.(mp4|webm|ogg|m3u8|mov|avi|mkv|flv|wmv|3gp|webm|ogv)($|\?|#)/i.test(proxiedVideo),
    [proxiedVideo]
  );

  useEffect(() => {
    try {
      localStorage.setItem("watch:playbackRate", String(playbackRate));
    } catch {
    }
  }, [playbackRate]);

  useEffect(() => {
    try {
      localStorage.setItem("watch:volume", String(volume));
    } catch {
    }
  }, [volume]);

  const downloadTarget = useMemo(() => {
    if (!fullVideo) return null;
    const trimmed = String(fullVideo).trim();
    const maybeConverted = convertSharingUrl(trimmed);

    // Local uploads: download via API so browser gets Content-Disposition.
    if (maybeConverted.includes("/uploads/") && maybeConverted.startsWith(API_BASE)) {
      const rel = maybeConverted.replace(API_BASE, "");
      return `${API_BASE}/api/download?url=${encodeURIComponent(rel)}`;
    }
    if (maybeConverted.startsWith("/uploads/")) {
      return `${API_BASE}/api/download?url=${encodeURIComponent(maybeConverted)}`;
    }

    // External direct files: only allow single-file downloads.
    if (/\.(mp4|webm|ogg|mov|mkv)($|[?#])/i.test(maybeConverted)) {
      return `${API_BASE}/api/download?url=${encodeURIComponent(maybeConverted)}`;
    }

    return null;
  }, [fullVideo]);

  const handleDownload = () => {
    if (downloadTarget) {
      window.open(downloadTarget, "_blank", "noopener,noreferrer");
      return;
    }

    if (fullVideo && /\.m3u8($|[?#])/i.test(String(fullVideo))) {
      toast.error("This video is an HLS stream (.m3u8) and cannot be downloaded as a single file. Use a direct .mp4 link instead.");
      return;
    }

    toast.error("This video link is not downloadable. Use a direct .mp4 link or upload a local file.");
  };

  const iframeSrc = useMemo(() => {
    const raw =
      (typeof (movie as any)?.videoUrl === "string" ? (movie as any).videoUrl : null) ||
      (typeof (movie as any)?.video_url === "string" ? (movie as any).video_url : null) ||
      null;
    if (!raw) return null;
    return raw.startsWith("/uploads") ? `${API_BASE}${raw}` : raw;
  }, [movie]);

  const showIframe = useMemo(() => {
    if (!iframeSrc) return false;
    if (!ALLOW_IFRAME_FALLBACK) return false;
    if (playbackMode === "embed") return true;
    if (playbackMode === "internal") return false;
    return blockedEmbed || forceIframe;
  }, [blockedEmbed, forceIframe, iframeSrc, playbackMode]);

  useEffect(() => {
    if (!id || !showIframe) return;
    recordPlayViewOnce();
  }, [id, showIframe]);

  const canUseInternalPlayerFeatures = useMemo(
    () => !showIframe && !!proxiedVideo && isDirectVideo,
    [showIframe, proxiedVideo, isDirectVideo]
  );

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    if (!canUseInternalPlayerFeatures) return;

    video.playbackRate = playbackRate;
    video.volume = volume;
  }, [canUseInternalPlayerFeatures, playbackRate, volume]);

  const iframeHost = useMemo(() => {
    try {
      return iframeSrc ? new URL(iframeSrc).hostname : "";
    } catch {
      return "";
    }
  }, [iframeSrc]);

  const isHglinkEmbed = useMemo(() => {
    try {
      if (!iframeSrc) return false;
      const u = new URL(iframeSrc);
      return /(^|\.)hglink\.to$/i.test(u.hostname) && u.pathname.startsWith("/e/");
    } catch {
      return false;
    }
  }, [iframeSrc]);

  useEffect(() => {
    try {
      if (!didInitIframeMaskRef.current) return;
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
    const MAX = 800;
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
        const raw = localStorage.getItem(k);
        if (raw === null) return null;
        const n = Number(raw);
        if (Number.isFinite(n) && n >= 0) return clamp(n);
        return null;
      } catch {
        return null;
      }
    };

    const isOshakurContent = /(^|\.|\/|\?)oshakurfilms\.com($|\/|\?|#)/i.test(iframeSrc);
    const isOshakur = (!!iframeHost && iframeHost.includes("oshakurfilms.com")) || isOshakurContent;
    const isHglink = !!iframeHost && /(^|\.)hglink\.to$/i.test(iframeHost);

    // Clear saved values for embeds we auto-mask so new defaults apply immediately.
    if (isOshakur || isHglink) {
      try {
        if (iframeHost) {
          localStorage.removeItem(`watch:iframeMaskTopPx:${iframeHost}`);
          localStorage.removeItem(`watch:iframeMaskBottomPx:${iframeHost}`);
          localStorage.removeItem(`watch:iframeMaskPx:${iframeHost}`);
        }
      } catch {}
    }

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
      if (isOshakurContent) {
        const isMobile = typeof window !== "undefined" && window.innerWidth < 768;
        setIframeMaskTopPx(isMobile ? 740 : 320);
        setIframeMaskBottomPx(isMobile ? 260 : 220);
      } else if (/(^|\.)hglink\.to$/i.test(iframeHost)) {
        // StreamHG-style embeds often render a top nav + bottom footer/copyright.
        const isMobile = typeof window !== "undefined" && window.innerWidth < 768;
        setIframeMaskTopPx(isMobile ? 260 : 260);
        setIframeMaskBottomPx(isMobile ? 520 : 220);
      } else if (iframeHost.includes("oshakurfilms.com")) {
        const isMobile = typeof window !== "undefined" && window.innerWidth < 768;
        setIframeMaskTopPx(isMobile ? 620 : 240);
        setIframeMaskBottomPx(isMobile ? 260 : 220);
      } else {
        setIframeMaskTopPx(140);
        setIframeMaskBottomPx(180);
      }
    }
  }, [iframeSrc, iframeHost]);

  const playerMode = useMemo<"video" | "iframe">(() => (showIframe ? "iframe" : "video"), [showIframe]);
  const isEmbedView = playbackMode === "embed" || playerMode === "iframe";
  const lockScrollView = true;

  useEffect(() => {
    if (!lockScrollView) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [lockScrollView]);

  useEffect(() => {
    // Block embedding external pages to avoid third-party ads/UI.
    if (!proxiedVideo) {
      setBlockedEmbed(false);
      return;
    }
    setBlockedEmbed(!isDirectVideo && !isHls);
  }, [proxiedVideo, isDirectVideo, isHls]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !proxiedVideo) return;
    if (showIframe) return;

    // Add error handling for video element
    const handleVideoError = (e: Event) => {
      const target = e.target as HTMLVideoElement;
      console.error('Video error:', target.error);
      
      let errorMessage = 'Video failed to load.';
      
      if (target.error) {
        switch (target.error.code) {
          case target.error.MEDIA_ERR_ABORTED:
            errorMessage = 'Video playback was aborted.';
            break;
          case target.error.MEDIA_ERR_NETWORK:
            errorMessage = 'Network error occurred while loading video.';
            break;
          case target.error.MEDIA_ERR_DECODE:
            errorMessage = 'Video format is corrupted or not supported by this browser.';
            break;
          case target.error.MEDIA_ERR_SRC_NOT_SUPPORTED:
            // Check if it's an uploaded file and provide specific guidance
            if (proxiedVideo && proxiedVideo.includes('/uploads/')) {
              errorMessage = 'This uploaded video format is not supported by your browser. Convert it to MP4 (H.264/AAC) and upload again.';
            } else {
              errorMessage = 'Video format not supported or host blocks streaming. Try Embed mode.';
            }
            break;
        }
      }

      const isDirectMediaIframeSrc = !!iframeSrc && /\.(mp4|webm|ogg|m3u8)($|[?#])/i.test(iframeSrc);
      const canEmbedFallback = playbackMode === "auto" && ALLOW_IFRAME_FALLBACK && !!iframeSrc && !isDirectMediaIframeSrc;
      if (canEmbedFallback) {
        setError(null);
        setForceIframe(true);
        setPlaybackMode("embed");
        return;
      }

      setError(errorMessage);
      if (playbackMode === "internal") {
        setForceIframe(false);
      } else {
        setForceIframe(true);
      }
    };

    const handleVideoLoadStart = () => {
      console.log('Video loading started:', proxiedVideo);
      setError(null);
    };

    const handleVideoCanPlay = () => {
      console.log('Video can play:', proxiedVideo);
      setError(null);
    };

    const handleVideoPlaying = () => {
      recordPlayViewOnce();
    };

    const handleVideoLoadedMetadata = () => {
      console.log('Video metadata loaded:', {
        duration: video.duration,
        width: video.videoWidth,
        height: video.videoHeight
      });

      try {
        const key = `watch:resumeSeconds:${id}`;
        const saved = Number(localStorage.getItem(key) ?? "0");
        if (Number.isFinite(saved) && saved > 5 && Number.isFinite(video.duration) && video.duration > 0) {
          const resumeAt = Math.min(saved, Math.max(0, video.duration - 3));
          if (resumeAt > 5 && Math.abs(video.currentTime - resumeAt) > 2) {
            video.currentTime = resumeAt;
          }
        }
      } catch {
      }
    };

    const handleTimeUpdate = () => {
      try {
        if (!id) return;
        if (!Number.isFinite(video.currentTime)) return;
        localStorage.setItem(`watch:resumeSeconds:${id}`, String(Math.floor(video.currentTime)));
      } catch {
      }
    };

    const handleVolumeChange = () => {
      if (!Number.isFinite(video.volume)) return;
      setVolume(video.volume);
    };

    const handleRateChange = () => {
      if (!Number.isFinite(video.playbackRate)) return;
      setPlaybackRate(video.playbackRate);
    };

    video.addEventListener('error', handleVideoError);
    video.addEventListener('loadstart', handleVideoLoadStart);
    video.addEventListener('canplay', handleVideoCanPlay);
    video.addEventListener('playing', handleVideoPlaying);
    video.addEventListener('loadedmetadata', handleVideoLoadedMetadata);
    video.addEventListener('timeupdate', handleTimeUpdate);
    video.addEventListener('volumechange', handleVolumeChange);
    video.addEventListener('ratechange', handleRateChange);

    // For any direct video file (mp4/webm/ogg/mov/avi/mkv/etc), set src directly.
    // Browser support varies; unsupported formats will trigger MEDIA_ERR_SRC_NOT_SUPPORTED.
    if (isDirectVideo && !isHls) {
      video.src = proxiedVideo;
      video.load();
    }

    return () => {
      video.removeEventListener('error', handleVideoError);
      video.removeEventListener('loadstart', handleVideoLoadStart);
      video.removeEventListener('canplay', handleVideoCanPlay);
      video.removeEventListener('playing', handleVideoPlaying);
      video.removeEventListener('loadedmetadata', handleVideoLoadedMetadata);
      video.removeEventListener('timeupdate', handleTimeUpdate);
      video.removeEventListener('volumechange', handleVolumeChange);
      video.removeEventListener('ratechange', handleRateChange);
    };
  }, [proxiedVideo, isDirectVideo, isHls, showIframe, playbackMode, iframeSrc, id]);

  useEffect(() => {
    if (!canUseInternalPlayerFeatures) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const video = videoRef.current;
      if (!video) return;
      const t = e.target as HTMLElement | null;
      const tag = t?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || (t as any)?.isContentEditable) return;

      if (e.key === " " || e.code === "Space") {
        e.preventDefault();
        if (video.paused) void video.play();
        else video.pause();
        return;
      }

      if (e.key === "ArrowRight") {
        e.preventDefault();
        video.currentTime = Math.min(video.duration || Infinity, video.currentTime + (e.shiftKey ? 30 : 10));
        return;
      }

      if (e.key === "ArrowLeft") {
        e.preventDefault();
        video.currentTime = Math.max(0, video.currentTime - (e.shiftKey ? 30 : 10));
        return;
      }

      if (e.key === "ArrowUp") {
        e.preventDefault();
        video.volume = Math.min(1, (Number.isFinite(video.volume) ? video.volume : 1) + 0.05);
        return;
      }

      if (e.key === "ArrowDown") {
        e.preventDefault();
        video.volume = Math.max(0, (Number.isFinite(video.volume) ? video.volume : 1) - 0.05);
        return;
      }

      if (e.key.toLowerCase() === "m") {
        e.preventDefault();
        video.muted = !video.muted;
        return;
      }

      if (e.key === ">" || e.key === ".") {
        e.preventDefault();
        const next = Math.min(4, Math.max(0.25, Number((video.playbackRate + 0.25).toFixed(2))));
        video.playbackRate = next;
        return;
      }

      if (e.key === "<" || e.key === ",") {
        e.preventDefault();
        const next = Math.min(4, Math.max(0.25, Number((video.playbackRate - 0.25).toFixed(2))));
        video.playbackRate = next;
        return;
      }

      if (e.key.toLowerCase() === "p") {
        e.preventDefault();
        const d: any = document as any;
        if (!d?.pictureInPictureEnabled) return;
        if ((document as any).pictureInPictureElement) {
          void (document as any).exitPictureInPicture?.();
        } else {
          void (video as any).requestPictureInPicture?.();
        }
      }

      if (e.key.toLowerCase() === "t") {
        e.preventDefault();
        setTheaterMode((v) => !v);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [canUseInternalPlayerFeatures]);

  // Setup HLS if needed
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !isHls || !proxiedVideo) return;
    if (showIframe) return;

    let destroyed = false;
    (async () => {
      try {
        const Hls = await loadHlsConstructor();
        if (!Hls || !Hls.isSupported || !Hls.isSupported()) {
          // Some browsers support native HLS or library missing
          video.src = proxiedVideo;
          return;
        }
        const hls = new Hls({
          // Set start level based on network tier if available
          startLevel: -1,
          capLevelOnFPSDrop: true,
          enableWorker: true,
        });
        hlsRef.current = hls;
        hls.attachMedia(video);
        hls.on(Hls.Events.MEDIA_ATTACHED, () => {
          hls.loadSource(proxiedVideo);
        });
        hls.on(Hls.Events.LEVEL_LOADED, () => {
          // no-op
        });
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          const lvls = hls.levels || [];
          setLevels(lvls.map((l: any, i: number) => ({ index: i, height: l.height, bitrate: l.bitrates || l.bitrate })));
          // Try set initial level from netTier
          try {
            const tier = localStorage.getItem("netTier");
            if (tier && lvls.length > 0) {
              let pick = -1; // auto default
              if (tier === "low") pick = Math.min(0, lvls.length - 1);
              else if (tier === "medium") pick = Math.max(0, Math.floor(lvls.length / 2));
              else if (tier === "high") pick = lvls.length - 1;
              if (pick >= 0) {
                hls.currentLevel = pick;
                setCurrentLevel(pick);
              }
            }
          } catch {}
        });
        hls.on(Hls.Events.ERROR, (_e: any, data: any) => {
          if (!data?.fatal) return;
          switch (data.type) {
            case Hls.ErrorTypes.NETWORK_ERROR:
              hls.startLoad();
              break;
            case Hls.ErrorTypes.MEDIA_ERROR:
              hls.recoverMediaError();
              break;
            default:
              {
                const isDirectMediaIframeSrc = !!iframeSrc && /\.(mp4|webm|ogg|m3u8)($|[?#])/i.test(iframeSrc);
                const canEmbedFallback = playbackMode === "auto" && ALLOW_IFRAME_FALLBACK && !!iframeSrc && !isDirectMediaIframeSrc;
                if (canEmbedFallback) {
                  setError(null);
                  setForceIframe(true);
                  setPlaybackMode("embed");
                } else {
                  setError(
                    "This video link is not accessible (404/blocked/expired). Please replace it with a working direct .mp4/.m3u8 link or an embeddable page link."
                  );
                  setForceIframe(false);
                }
              }
              try { hls.destroy(); } catch {}
              break;
          }
        });
      } catch (e) {
        // Fallback to native
        video.src = proxiedVideo;
      }
    })();

    return () => {
      destroyed = true;
      try { hlsRef.current?.destroy?.(); } catch {}
      hlsRef.current = null;
    };
  }, [isHls, proxiedVideo, showIframe, playbackMode, iframeSrc]);

  return (
    <div className={lockScrollView ? "h-[100dvh] bg-background overflow-hidden" : "min-h-screen bg-background"}>
      {/* Back Button - Mobile optimized */}
      <div className="fixed top-2 left-2 z-50 md:top-4 md:left-4">
        <Link to={"/"}>
          <Button variant="ghost" size="sm" className="bg-black/50 backdrop-blur-sm hover:bg-black/70 px-2 py-1 md:px-4 md:py-2">
            <ArrowLeft className="h-4 w-4 md:h-5 md:w-5 mr-1 md:mr-2" />
            <span className="text-xs md:text-sm">Back</span>
          </Button>
        </Link>
      </div>

      {/* Video Player - Responsive aspect ratio */}
      <div
        className={lockScrollView || theaterMode ? "relative w-full bg-black overflow-hidden" : "relative w-full bg-black aspect-video overflow-hidden"}
        style={lockScrollView ? { height: "100dvh" } : theaterMode ? { height: "80vh" } : undefined}
      >
        <div className="absolute inset-0">
          {/* Playback Mode Controls - Mobile optimized */}
          <div className="absolute top-2 right-2 z-50 flex flex-wrap items-center gap-1 md:top-4 md:right-4 md:gap-2">
            <Button
              size="sm"
              variant={playbackMode === "auto" ? "secondary" : "outline"}
              onClick={() => setPlaybackMode("auto")}
              className="text-xs px-2 py-1 md:text-sm md:px-3"
            >Auto</Button>
            <Button
              size="sm"
              variant={playbackMode === "internal" ? "secondary" : "outline"}
              onClick={() => {
                setPlaybackMode("internal");
                setForceIframe(false);
              }}
              className="text-xs px-2 py-1 md:text-sm md:px-3"
            >Internal</Button>
            <Button
              size="sm"
              variant={playbackMode === "embed" ? "secondary" : "outline"}
              onClick={() => {
                setPlaybackMode("embed");
                setForceIframe(true);
              }}
              disabled={!ALLOW_IFRAME_FALLBACK}
              className="text-xs px-2 py-1 md:text-sm md:px-3"
            >Embed</Button>

            <Button
              size="sm"
              variant="outline"
              onClick={handleDownload}
              disabled={!movie}
              className="text-xs px-2 py-1 md:text-sm md:px-3"
              title="Download video file"
            >
              <Download className="h-3 w-3 md:h-4 md:w-4" />
              <span className="ml-1 hidden sm:inline">Download</span>
            </Button>

            {!showIframe && proxiedVideo && isDirectVideo && (
              <>
                <Button
                  size="sm"
                  variant={theaterMode ? "secondary" : "outline"}
                  onClick={() => setTheaterMode((v) => !v)}
                  className="text-xs px-2 py-1 md:text-sm md:px-3"
                  title="Theater mode (T)"
                >
                  <RectangleHorizontal className="h-3 w-3 md:h-4 md:w-4" />
                </Button>

                <div className="relative">
                  <Button
                    size="sm"
                    variant={showSpeedMenu ? "secondary" : "outline"}
                    onClick={() => setShowSpeedMenu((v) => !v)}
                    className="text-xs px-2 py-1 md:text-sm md:px-3"
                    title="Playback speed"
                  >
                    <Gauge className="h-3 w-3 md:h-4 md:w-4" />
                    <span className="ml-1 hidden md:inline">{playbackRate}x</span>
                  </Button>
                  {showSpeedMenu && (
                    <div className="absolute right-0 mt-1 bg-black/90 border border-border rounded-md p-1 z-50 min-w-28">
                      {[0.5, 0.75, 1, 1.25, 1.5, 2].map((r) => (
                        <button
                          key={r}
                          className={`w-full text-left px-2 py-1 text-xs md:text-sm rounded ${playbackRate === r ? "bg-white/10" : "hover:bg-white/5"}`}
                          onClick={() => {
                            const v = videoRef.current;
                            if (v) v.playbackRate = r;
                            setPlaybackRate(r);
                            setShowSpeedMenu(false);
                          }}
                        >
                          {r}x
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <Button
                  size="sm"
                  variant="outline"
                  onClick={async () => {
                    const video = videoRef.current as any;
                    if (!video) return;
                    const d: any = document as any;
                    if (!d?.pictureInPictureEnabled) {
                      toast.error("Picture-in-Picture is not supported in this browser.");
                      return;
                    }
                    try {
                      if (d.pictureInPictureElement) await d.exitPictureInPicture();
                      else await video.requestPictureInPicture();
                    } catch {
                      toast.error("Could not start Picture-in-Picture.");
                    }
                  }}
                  className="text-xs px-2 py-1 md:text-sm md:px-3"
                  title="Picture-in-Picture (P)"
                >
                  <PictureInPicture2 className="h-3 w-3 md:h-4 md:w-4" />
                </Button>
              </>
            )}
          </div>
          {loading || resolvingUrl ? (
            <div className="w-full h-full flex flex-col items-center justify-center text-gray-400 gap-3 px-4 py-6 text-center md:px-6">
              <div className="text-sm md:text-base">{resolvingUrl ? 'Resolving video URL...' : 'Loading...'}</div>
            </div>
          ) : error ? (
            <div className="w-full h-full flex items-center justify-center px-4 py-6 text-center md:px-6">
              <div className="max-w-xl">
                <div className="text-red-400 text-lg font-semibold mb-3">⚠️ Video Playback Error</div>
                <div className="text-white text-sm md:text-base mb-4">{error}</div>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                  {proxiedVideo && proxiedVideo.includes('/uploads/') && (
                    <>
                      <Button
                        variant="secondary"
                        onClick={() => setPlaybackMode("embed")}
                        disabled={!ALLOW_IFRAME_FALLBACK}
                        className="text-sm"
                      >
                        Try Embed Mode
                      </Button>
                      <Button variant="outline" onClick={() => window.location.reload()} className="text-sm">
                        Reload Page
                      </Button>
                    </>
                  )}
                  {!proxiedVideo?.includes('/uploads/') && (
                    <>
                      <Button
                        variant="secondary"
                        onClick={() => setPlaybackMode("embed")}
                        disabled={!ALLOW_IFRAME_FALLBACK}
                        className="text-sm"
                      >
                        Use Embed
                      </Button>
                      <Button variant="outline" onClick={() => setForceIframe(false)} className="text-sm">
                        Retry
                      </Button>
                    </>
                  )}
                </div>
                {proxiedVideo && proxiedVideo.includes('/uploads/') && (
                  <div className="mt-4 text-xs text-gray-400">
                    💡 Tip: MP4 format works best. Convert your video to MP4 for better compatibility.
                  </div>
                )}
              </div>
            </div>
          ) : showIframe && iframeSrc ? (
            <div className="w-full h-full bg-black relative overflow-hidden">
              {isHglinkEmbed ? (
                <iframe
                  src={iframeSrc}
                  className="absolute"
                  frameBorder={0}
                  marginWidth={0}
                  marginHeight={0}
                  scrolling="no"
                  allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
                  referrerPolicy="no-referrer"
                  allowFullScreen
                  style={{
                    top: isEmbedView ? -iframeMaskTopPx : 0,
                    left: isEmbedView ? -18 : 0,
                    width: isEmbedView ? "calc(100% + 36px)" : "100%",
                    height: isEmbedView
                      ? `calc(100% + ${iframeMaskTopPx + iframeMaskBottomPx}px)`
                      : "100%",
                  }}
                />
              ) : (
                <iframe
                  src={iframeSrc}
                  className="absolute"
                  frameBorder="0"
                  scrolling="no"
                  allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
                  referrerPolicy="no-referrer"
                  sandbox="allow-scripts allow-forms allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation allow-downloads allow-modals"
                  allowFullScreen
                  style={{
                    top: -iframeMaskTopPx,
                    left: isEmbedView ? -18 : 0,
                    width: isEmbedView ? "calc(100% + 36px)" : "100%",
                    height: `calc(100% + ${iframeMaskTopPx + iframeMaskBottomPx}px)`,
                  }}
                />
              )}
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
          ) : proxiedVideo && isDirectVideo ? (
            <>
              <video
                ref={videoRef}
                src={isHls ? undefined : proxiedVideo}
                poster={fullPoster}
                controls
                className="w-full h-full object-contain bg-black"
                preload="metadata"
              />
            </>
          ) : proxiedVideo ? (
            <div className="w-full h-full flex items-center justify-center text-gray-300 px-6 text-center">
              <div className="max-w-xl">
                <div className="text-lg font-semibold mb-2">No direct stream available</div>
                <div className="text-sm text-muted-foreground mb-4">Try switching to Embed mode for this host.</div>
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
            <div className="w-full h-full flex items-center justify-center text-gray-400">No video available</div>
          )}
        </div>
      </div>

    </div>
  );
};

export default WatchMovie;
