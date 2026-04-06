import { useState, useEffect, useMemo, useRef } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { motion, useScroll, useTransform } from "framer-motion";
import { Play, Plus, Share2, Download, Heart, Star, Clock, Calendar, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import Header from "@/components/Header";
import MovieCarousel from "@/components/MovieCarousel";
import ResponsiveAd from "@/components/ads/ResponsiveAd";
import Footer from "@/components/Footer";
import { useQuery } from "@tanstack/react-query";
import { incrementMovieView } from "@/utils/movieUtils";
import { API_BASE } from "@/config/api";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { resolveShortUrl } from "@/utils/videoResolver";
import { alertError, alertSuccess } from "@/lib/sweetalert";
import { convertSharingUrl } from "@/utils/smartUrlProcessor";
import { toast } from "sonner";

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

function isDirectVideoUrl(u: string) {
  return /\.(mp4|webm|ogg|m3u8)($|\?|#)/i.test(String(u || ""));
}

function isHglinkEmbedUrl(u: string) {
  try {
    const url = new URL(String(u || ""));
    return /(^|\.)hglink\.to$/i.test(url.hostname) && url.pathname.startsWith("/e/");
  } catch {
    return false;
  }
}

const MovieDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [isLiked, setIsLiked] = useState(false);
  const [isInList, setIsInList] = useState(false);
  const [bgLoaded, setBgLoaded] = useState(false);
  const [trailerOpen, setTrailerOpen] = useState(false);
  const [resolvedTrailerUrl, setResolvedTrailerUrl] = useState<string | null>(null);
  const [trailerError, setTrailerError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<any>(null);
  const { scrollY } = useScroll();
  const parallaxY = useTransform(scrollY, [0, 600], [0, -50]);

  const { data: ratingStats, refetch: refetchRatingStats } = useQuery({
    queryKey: ["movie-rating", id],
    queryFn: async () => {
      if (!id) return { avg: 0, count: 0, userRating: null };
      const token = localStorage.getItem("authToken");
      const res = await fetch(`${API_BASE}/movies/${id}/rating`, {
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to fetch rating");
      return res.json();
    },
    enabled: !!id,
  });

  const [savingRating, setSavingRating] = useState(false);
  const [hoverRating, setHoverRating] = useState<number | null>(null);

  const currentUserRating: number | null =
    typeof ratingStats?.userRating === "number" ? ratingStats.userRating : null;
  const avgRating: number = typeof ratingStats?.avg === "number" ? ratingStats.avg : 0;
  const ratingCount: number = typeof ratingStats?.count === "number" ? ratingStats.count : 0;

  const submitRating = async (value: number) => {
    if (!id) return;
    const token = localStorage.getItem("authToken");
    if (!token) {
      await alertError("Login required", "Please login to rate this movie.");
      return;
    }

    setSavingRating(true);
    try {
      const res = await fetch(`${API_BASE}/movies/${id}/rating`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        credentials: "include",
        body: JSON.stringify({ rating: value }),
      });
      if (!res.ok) {
        const payload = await res.json().catch(() => null);
        throw new Error(payload?.message || "Failed to submit rating");
      }
      await alertSuccess("Thank you!", "Your rating has been saved.");
      await refetchRatingStats();
    } catch (e: any) {
      await alertError("Rating failed", e?.message);
    } finally {
      setSavingRating(false);
    }
  };

  // Fetch movie details from API
  const { data: movie, isLoading, isError } = useQuery({
    queryKey: ["movie", id],
    queryFn: async () => {
      if (!id) return null;
      const res = await fetch(`${API_BASE}/movies/${id}`);
      if (!res.ok) throw new Error("Failed to fetch movie");
      return res.json();
    },
    enabled: !!id,
  });

  // Fetch related movies
  const { data: relatedMovies = [] } = useQuery({
    queryKey: ["related-movies", id],
    queryFn: async () => {
      if (!id || !movie) return [];
      const res = await fetch(`${API_BASE}/movies`);
      if (!res.ok) return [];
      const allMovies = await res.json();
      return allMovies
        .filter((m: any) => m.id !== parseInt(id) && m.category === movie.category)
        .slice(0, 5);
    },
    enabled: !!id && !!movie,
  });

  useEffect(() => {
    if (movie?.posterUrl) {
      setBgLoaded(false);
      const img = new Image();
      img.src = movie.posterUrl;
      img.onload = () => setBgLoaded(true);
    }
    
    // Increment movie view count when movie details are loaded
    if (id) {
      incrementMovieView(id);
    }
  }, [movie, id]);

  // Check if movie is in user's list
  useEffect(() => {
    if (!id) return;
    try {
      const myList = JSON.parse(localStorage.getItem("myList") || "[]");
      setIsInList(myList.some((item: any) => String(item.id) === id));
    } catch {
      setIsInList(false);
    }
  }, [id]);

  const toggleMyList = () => {
    if (!id || !movie) return;
    try {
      const myList = JSON.parse(localStorage.getItem("myList") || "[]");
      if (isInList) {
        const updated = myList.filter((item: any) => String(item.id) !== id);
        localStorage.setItem("myList", JSON.stringify(updated));
        setIsInList(false);
      } else {
        const updated = [...myList, { id: String(movie.id), title: movie.title }];
        localStorage.setItem("myList", JSON.stringify(updated));
        setIsInList(true);
      }
      // Trigger storage event for other components
      window.dispatchEvent(new Event("mylist:changed"));
    } catch (error) {
      console.error("Failed to update my list:", error);
    }
  };

  const handleWatchMovie = () => {
    navigate(`/watch/${id}`);
  };

  const rawMainVideoUrl = useMemo(() => {
    if (!movie) return null;
    const raw =
      (typeof (movie as any).videoUrl === "string" ? (movie as any).videoUrl : null) ||
      (typeof (movie as any).video_url === "string" ? (movie as any).video_url : null);
    const t = raw?.trim();
    return t || null;
  }, [movie]);

  const fullMainVideoForDownload = useMemo(() => {
    if (!rawMainVideoUrl) return null;
    return rawMainVideoUrl.startsWith("/uploads") ? `${API_BASE}${rawMainVideoUrl}` : rawMainVideoUrl;
  }, [rawMainVideoUrl]);

  const downloadTarget = useMemo(() => {
    if (!fullMainVideoForDownload) return null;
    const trimmed = String(fullMainVideoForDownload).trim();
    const maybeConverted = convertSharingUrl(trimmed);
    if (maybeConverted.includes("/uploads/") && maybeConverted.startsWith(API_BASE)) {
      const rel = maybeConverted.replace(API_BASE, "");
      return `${API_BASE}/api/download?url=${encodeURIComponent(rel)}`;
    }
    if (maybeConverted.startsWith("/uploads/")) {
      return `${API_BASE}/api/download?url=${encodeURIComponent(maybeConverted)}`;
    }
    if (/\.(mp4|webm|ogg|mov|mkv)($|[?#])/i.test(maybeConverted)) {
      return `${API_BASE}/api/download?url=${encodeURIComponent(maybeConverted)}`;
    }
    return null;
  }, [fullMainVideoForDownload]);

  const handleDownload = () => {
    toast.message(downloadTarget ? "Starting download…" : "Download not available for this link");
    if (downloadTarget) {
      const a = document.createElement("a");
      a.href = downloadTarget;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      document.body.appendChild(a);
      a.click();
      a.remove();
      return;
    }
    if (fullMainVideoForDownload && /\.m3u8($|[?#])/i.test(fullMainVideoForDownload)) {
      void alertError(
        "Not downloadable",
        "HLS (.m3u8) cannot be saved as a single file. Use a direct .mp4 link or upload the file to your server."
      );
      return;
    }
    void alertError(
      "Download not available",
      "This movie is not a direct file (embed/player links cannot be downloaded). Use an uploaded video or a direct .mp4/.webm link in admin."
    );
  };

  const trailerUrlRaw = useMemo(() => {
    const t = (movie as any)?.trailerUrl || (movie as any)?.trailer;
    return typeof t === "string" ? t.trim() : "";
  }, [movie]);

  const trailerUrlFull = useMemo(() => {
    if (!trailerUrlRaw) return "";
    return trailerUrlRaw.startsWith("/uploads") ? `${API_BASE}${trailerUrlRaw}` : trailerUrlRaw;
  }, [trailerUrlRaw]);

  const isTrailerDirect = useMemo(() => (trailerUrlFull ? isDirectVideoUrl(trailerUrlFull) : false), [trailerUrlFull]);
  const isTrailerHls = useMemo(() => (trailerUrlFull ? /\.m3u8($|\?|#)/i.test(trailerUrlFull) : false), [trailerUrlFull]);
  const isTrailerHglinkEmbed = useMemo(() => (trailerUrlFull ? isHglinkEmbedUrl(trailerUrlFull) : false), [trailerUrlFull]);

  useEffect(() => {
    let active = true;
    if (!trailerOpen) {
      setTrailerError(null);
      setResolvedTrailerUrl(null);
      try {
        hlsRef.current?.destroy?.();
      } catch {
      }
      hlsRef.current = null;
      return;
    }

    (async () => {
      try {
        setTrailerError(null);
        setResolvedTrailerUrl(null);
        if (!trailerUrlFull) {
          setTrailerError("Trailer not available");
          return;
        }

        const needsResolve = /hglink\.to|bit\.ly/i.test(trailerUrlFull) && !trailerUrlFull.includes("/e/");
        const resolved = needsResolve ? await resolveShortUrl(trailerUrlFull) : trailerUrlFull;
        if (!active) return;
        setResolvedTrailerUrl(resolved);
      } catch (e: any) {
        if (!active) return;
        setTrailerError(e?.message || "Failed to load trailer");
        setResolvedTrailerUrl(trailerUrlFull);
      }
    })();

    return () => {
      active = false;
    };
  }, [trailerOpen, trailerUrlFull]);

  useEffect(() => {
    const video = videoRef.current;
    if (!trailerOpen) return;
    if (!video) return;
    if (!resolvedTrailerUrl) return;

    if (!/\.m3u8($|\?|#)/i.test(resolvedTrailerUrl)) {
      video.src = resolvedTrailerUrl;
      video.load();
      return;
    }

    (async () => {
      try {
        const Hls = await loadHlsConstructor();
        if (!Hls || !Hls.isSupported || !Hls.isSupported()) {
          video.src = resolvedTrailerUrl;
          return;
        }
        const hls = new Hls({ enableWorker: true });
        hlsRef.current = hls;
        hls.attachMedia(video);
        hls.on(Hls.Events.MEDIA_ATTACHED, () => {
          hls.loadSource(resolvedTrailerUrl);
        });
      } catch {
        video.src = resolvedTrailerUrl;
      }
    })();

    return () => {
      try {
        hlsRef.current?.destroy?.();
      } catch {
      }
      hlsRef.current = null;
    };
  }, [resolvedTrailerUrl, trailerOpen]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="animate-pulse">
          <div className="h-96 bg-muted"></div>
          <div className="container mx-auto px-4 py-8 space-y-4">
            <div className="h-8 w-3/4 bg-muted rounded"></div>
            <div className="h-4 w-1/2 bg-muted rounded"></div>
            <div className="h-20 w-full bg-muted rounded"></div>
          </div>
        </div>
      </div>
    );
  }

  if (isError || !movie) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="container mx-auto px-4 py-8 text-center">
          <h1 className="text-2xl font-bold mb-4">Movie not found</h1>
          <Button onClick={() => navigate("/movies")}>Back to Movies</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      {/* Top Banner Ad - Above Movie Details */}
      <div className="w-full max-w-7xl mx-auto px-4 py-4">
        <ResponsiveAd placement="top" />
      </div>

      {/* Hero Section */}
      <div className="relative h-96 overflow-hidden">
        {movie.posterUrl && (
          <div
            className={`absolute inset-0 bg-cover bg-center transition-opacity duration-1000 ${
              bgLoaded ? "opacity-100" : "opacity-0"
            }`}
            style={{ backgroundImage: `url(${movie.posterUrl})` }}
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-background via-background/50 to-transparent" />
        <motion.div
          style={{ y: parallaxY }}
          className="relative container mx-auto px-4 h-full flex items-end pb-8"
        >
          <div className="space-y-4">
            <Button
              variant="ghost"
              className="text-white hover:bg-white/20"
              onClick={() => navigate(-1)}
            >
              <ArrowLeft className="mr-2 h-4 w-4" />
              Back
            </Button>

            <h1 className="text-4xl md:text-6xl font-bold text-white">{movie.title}</h1>

            <div className="flex flex-wrap items-center gap-3 text-white">
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((v) => {
                  const active = (hoverRating ?? currentUserRating ?? 0) >= v;
                  return (
                    <button
                      key={v}
                      type="button"
                      disabled={savingRating}
                      onMouseEnter={() => setHoverRating(v)}
                      onMouseLeave={() => setHoverRating(null)}
                      onClick={() => submitRating(v)}
                      className="p-0.5"
                      aria-label={`Rate ${v} star`}
                    >
                      <Star
                        className={`w-5 h-5 ${active ? "text-yellow-400 fill-yellow-400" : "text-white/60"}`}
                      />
                    </button>
                  );
                })}
              </div>
              <div className="text-sm text-white/90">
                <span className="font-semibold">{avgRating.toFixed(1)}</span>
                <span> / 5</span>
                <span className="ml-2 text-white/70">({ratingCount} ratings)</span>
              </div>
            </div>

            <div className="flex items-center space-x-4 text-white">
              <span>{movie.year}</span>
              <span>•</span>
              <span>{movie.duration}</span>
              <span>•</span>
              <span className="flex items-center">
                <Star className="w-4 h-4 text-yellow-400 fill-yellow-400 mr-1" />
                {avgRating ? avgRating.toFixed(1) : movie.rating}
              </span>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Content Section */}
      <div className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Main Content */}
          <div className="lg:col-span-2 space-y-6">
            {/* Mid-content Ad - Above Actions */}
            <div className="mb-6">
              <ResponsiveAd placement="in-content" className="w-full" />
            </div>
            
            {/* Actions */}
            <div className="relative z-10 flex flex-wrap gap-4">
              <Button onClick={handleWatchMovie} className="flex items-center space-x-2">
                <Play className="h-5 w-5" />
                <span>Watch Now</span>
              </Button>
              {downloadTarget ? (
                <Button variant="secondary" onClick={handleDownload} className="flex items-center space-x-2">
                  <Download className="h-5 w-5" />
                  <span>Download</span>
                </Button>
              ) : null}
              {trailerUrlRaw ? (
                <Button variant="secondary" onClick={() => setTrailerOpen(true)} className="flex items-center space-x-2">
                  <Play className="h-5 w-5" />
                  <span>Watch Trailer</span>
                </Button>
              ) : null}
              <Button
                variant="outline"
                onClick={toggleMyList}
                className={isInList ? "border-cinema-blue text-cinema-blue" : ""}
              >
                <Heart className={`h-5 w-5 mr-2 ${isInList ? "fill-current" : ""}`} />
                {isInList ? "Remove from List" : "Add to List"}
              </Button>
              <Button variant="outline">
                <Share2 className="h-5 w-5 mr-2" />
                Share
              </Button>
            </div>

            {/* Description */}
            <div>
              <h2 className="text-2xl font-semibold mb-4">About</h2>
              <p className="text-muted-foreground leading-relaxed">
                {movie.description || "No description available for this movie."}
              </p>
            </div>

            {/* In-content Ad - After Description */}
            <div className="my-8">
              <ResponsiveAd placement="in-content" className="w-full" />
            </div>

            {/* Additional Info */}
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              <div>
                <div className="flex items-center text-muted-foreground">
                  <Calendar className="h-4 w-4 mr-2" />
                  <span>Released</span>
                </div>
                <p className="font-medium">{movie.year}</p>
              </div>
              <div>
                <div className="flex items-center text-muted-foreground">
                  <Clock className="h-4 w-4 mr-2" />
                  <span>Duration</span>
                </div>
                <p className="font-medium">{movie.duration || "2h 28m"}</p>
              </div>
              <div>
                <div className="flex items-center text-muted-foreground">
                  <Star className="h-4 w-4 mr-2" />
                  <span>Rating</span>
                </div>
                <p className="font-medium">{movie.rating || "N/A"}</p>
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Sidebar Ad - Top */}
            <div className="hidden lg:block">
              <ResponsiveAd placement="sidebar" className="w-full" />
            </div>
            
            {movie.posterUrl && (
              <div className="rounded-lg overflow-hidden">
                <img
                  src={movie.posterUrl}
                  alt={movie.title}
                  className="w-full h-auto"
                />
              </div>
            )}
            
            {/* Sidebar Ad - Bottom */}
            <div className="hidden lg:block">
              <ResponsiveAd placement="sidebar" className="w-full" />
            </div>
          </div>
        </div>

        {/* Related Movies */}
        {relatedMovies.length > 0 && (
          <div className="mt-12">
            {/* Pre-related-movies Ad */}
            <div className="mb-8">
              <ResponsiveAd placement="in-content" className="w-full" />
            </div>
            
            <h2 className="text-2xl font-semibold mb-6">Related Movies</h2>
            <MovieCarousel
              title=""
              movies={relatedMovies.map((m: any) => ({
                id: String(m.id),
                title: m.title,
                poster: m.posterUrl || "/placeholder.svg",
                rating: Number(m.rating || 0),
                year: String(m.year || ""),
                category: m.category,
              }))}
            />
          </div>
        )}
        
        {/* Bottom Banner Ad - After Related Movies */}
        <div className="mt-12">
          <ResponsiveAd placement="footer" className="w-full" />
        </div>
        
        {/* Mobile Sticky Ad */}
        <div className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-background/95 backdrop-blur-sm border-t border-border">
          <div className="p-2">
            <ResponsiveAd placement="mobile-banner" className="w-full max-w-sm mx-auto" />
          </div>
        </div>
      </div>

      <Footer />

      <Dialog open={trailerOpen} onOpenChange={setTrailerOpen}>
        <DialogContent className="max-w-5xl p-0 overflow-hidden">
          <DialogHeader className="p-4 pb-2">
            <DialogTitle>Trailer</DialogTitle>
          </DialogHeader>
          <div className="px-4 pb-4">
            <div className="relative w-full overflow-hidden rounded-lg bg-black" style={{ paddingBottom: "56.25%" }}>
              <div className="absolute inset-0">
                {trailerError ? (
                  <div className="h-full w-full flex items-center justify-center text-sm text-muted-foreground">
                    {trailerError}
                  </div>
                ) : resolvedTrailerUrl ? (
                  isDirectVideoUrl(resolvedTrailerUrl) ? (
                    <video
                      ref={videoRef}
                      className="w-full h-full"
                      controls
                      playsInline
                      preload="metadata"
                    />
                  ) : (
                    <iframe
                      src={resolvedTrailerUrl}
                      className="w-full h-full"
                      frameBorder={0}
                      allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
                      referrerPolicy="no-referrer"
                      sandbox={isTrailerHglinkEmbed ? undefined : "allow-scripts allow-forms allow-same-origin allow-presentation allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation"}
                      allowFullScreen
                    />
                  )
                ) : (
                  <div className="h-full w-full flex items-center justify-center text-sm text-muted-foreground">Loading trailer...</div>
                )}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default MovieDetails;
