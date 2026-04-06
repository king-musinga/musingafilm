import HeroBanner from "@/components/HeroBanner";
import EnhancedMovieCarousel from "@/components/EnhancedMovieCarousel";
import AgasobanuyeList from "@/components/AgasobanuyeList";
import MovieSlideshow from "@/components/MovieSlideshow";
import Header from "@/components/Header";
import ResponsiveAd from "@/components/ads/ResponsiveAd";
import React from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation, useNavigate, Link } from "react-router-dom";
import { useMemo, useEffect, useRef, useState } from "react";
import { incrementMovieView, getMovieViews, generateMovieThumbnail } from "@/utils/movieUtils";
import { API_BASE } from "@/config/api";
import Footer from "@/components/Footer";

// Removed duplicate utility functions - now imported from @/utils/movieUtils

function useQueryParams() {
  const { search } = useLocation();
  return useMemo(() => new URLSearchParams(search), [search]);
}

// Local lightweight canvas rain effect
function RainEffect({ drops = 120, speed = 1, opacity = 0.6, className = "" }: { drops?: number; speed?: number; opacity?: number; className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    const canvas = canvasRef.current;
    if (!canvas || !isMountedRef.current) return;
    
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    const DPR = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      if (!isMountedRef.current) return;
      const parent = canvas.parentElement;
      if (!parent) return;
      
      width = (parent?.clientWidth || window.innerWidth);
      height = (parent?.clientHeight || 400);
      
      // Only update if canvas is still mounted
      if (isMountedRef.current && canvas) {
        canvas.width = Math.floor(width * DPR);
        canvas.height = Math.floor(height * DPR);
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      }
    };

    resize();
    window.addEventListener("resize", resize);

    type Drop = { x: number; y: number; len: number; vy: number; alpha: number };
    const N = Math.max(30, drops);
    const pool: Drop[] = new Array(N).fill(0).map(() => newDrop());

    function newDrop(): Drop {
      const len = 8 + Math.random() * 16;
      const vy = (200 + Math.random() * 250) * speed;
      return { x: Math.random() * width, y: Math.random() * height, len, vy, alpha: opacity * (0.6 + Math.random() * 0.4) };
    }

    let last = performance.now();
    const loop = (t: number) => {
      if (!isMountedRef.current) return;
      
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      
      if (ctx && isMountedRef.current) {
        ctx.clearRect(0, 0, width, height);
        ctx.strokeStyle = `rgba(180,200,255,${opacity})`;
        ctx.lineWidth = 1;
        ctx.lineCap = "round";
        
        for (let i = 0; i < pool.length; i++) {
          const d = pool[i];
          d.y += d.vy * dt;
          if (d.y - d.len > height) {
            pool[i] = newDrop();
            pool[i].y = -Math.random() * 50;
            continue;
          }
          ctx.globalAlpha = d.alpha;
          ctx.beginPath();
          ctx.moveTo(d.x, d.y - d.len);
          ctx.lineTo(d.x, d.y);
          ctx.stroke();
        }
      }
      
      if (isMountedRef.current) {
        rafRef.current = requestAnimationFrame(loop);
      }
    };

    if (isMountedRef.current) {
      rafRef.current = requestAnimationFrame(loop);
    }

    return () => {
      isMountedRef.current = false;
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      window.removeEventListener("resize", resize);
    };
  }, [drops, speed, opacity]);

  return <canvas ref={canvasRef} className={`pointer-events-none absolute inset-0 z-20 mix-blend-screen ${className}`.trim()} />;
}

function SunlightEffect({ rays = 18, opacity = 0.28, className = "" }: { rays?: number; opacity?: number; className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    const canvas = canvasRef.current;
    if (!canvas || !isMountedRef.current) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 0;
    let height = 0;
    const DPR = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      if (!isMountedRef.current) return;
      const parent = canvas.parentElement;
      if (!parent) return;

      width = (parent?.clientWidth || window.innerWidth);
      height = (parent?.clientHeight || 400);

      if (isMountedRef.current && canvas) {
        canvas.width = Math.floor(width * DPR);
        canvas.height = Math.floor(height * DPR);
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      }
    };

    resize();
    window.addEventListener("resize", resize);

    const cx = () => width * 0.18;
    const cy = () => height * 0.25;
    const baseRadius = () => Math.min(width, height) * 0.22;

    let last = performance.now();
    let phase = 0;
    const loop = (t: number) => {
      if (!isMountedRef.current) return;
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      phase += dt * 0.35;

      ctx.clearRect(0, 0, width, height);

      const g = ctx.createRadialGradient(cx(), cy(), 0, cx(), cy(), baseRadius() * 2.3);
      g.addColorStop(0, `rgba(255, 248, 210, ${0.9 * opacity})`);
      g.addColorStop(0.35, `rgba(255, 228, 170, ${0.28 * opacity})`);
      g.addColorStop(1, `rgba(255, 255, 255, 0)`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);

      const R = baseRadius();
      const rayCount = Math.max(8, rays);
      for (let i = 0; i < rayCount; i++) {
        const a = (i / rayCount) * Math.PI * 2 + phase;
        const len = R * (1.2 + 0.35 * Math.sin(phase * 1.5 + i));
        const x1 = cx() + Math.cos(a) * (R * 0.55);
        const y1 = cy() + Math.sin(a) * (R * 0.55);
        const x2 = cx() + Math.cos(a) * len;
        const y2 = cy() + Math.sin(a) * len;

        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.strokeStyle = `rgba(255, 245, 205, ${0.14 * opacity})`;
        ctx.lineWidth = 3;
        ctx.lineCap = "round";
        ctx.stroke();
      }

      if (isMountedRef.current) rafRef.current = requestAnimationFrame(loop);
    };

    if (isMountedRef.current) rafRef.current = requestAnimationFrame(loop);

    return () => {
      isMountedRef.current = false;
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      window.removeEventListener("resize", resize);
    };
  }, [rays, opacity]);

  return <canvas ref={canvasRef} className={`pointer-events-none absolute inset-0 z-20 mix-blend-screen ${className}`.trim()} />;
}

const Home = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const params = useQueryParams();
  const q = (params.get("q") || "").trim().toLowerCase();
  const categoryParam = (params.get("category") || params.get("cat") || "").trim().toLowerCase();
  const mylistParam = (params.get("mylist") || "").trim() === "1";

  const normalizeText = (value: unknown) => {
    try {
      return String(value ?? "")
        .normalize("NFKD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim()
        .replace(/\s+/g, " ");
    } catch {
      return String(value ?? "").toLowerCase().trim().replace(/\s+/g, " ");
    }
  };

  // Check if we're on the main homepage (not movies, categories, or mylist pages)
  const isMainHomepage = location.pathname === "/" && !mylistParam && !categoryParam;

  const { data: movies = [], isLoading, isError } = useQuery({
    queryKey: ["public-movies"],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/movies`);
      if (!res.ok) throw new Error("Failed to load movies");
      return res.json();
    },
  });

  useEffect(() => {
    if (!showSplash) return;
    if (isLoading) return;

    const minMs = 1200;
    const maxMs = 5000;
    const elapsed = Date.now() - splashStartRef.current;
    const remaining = Math.max(0, minMs - elapsed);
    const hideDelay = Math.min(Math.max(0, remaining), Math.max(0, maxMs - elapsed));
    const t = window.setTimeout(() => setShowSplash(false), hideDelay);
    return () => window.clearTimeout(t);
  }, [isLoading, showSplash]);

  const { data: ratingMap = {} } = useQuery({
    queryKey: ["movie-ratings", (movies || []).map((m: any) => m.id).join(",")],
    queryFn: async () => {
      const ids = (movies || []).map((m: any) => m.id).filter(Boolean).join(",");
      if (!ids) return {};
      const res = await fetch(`${API_BASE}/movies/ratings?ids=${encodeURIComponent(ids)}`);
      if (!res.ok) return {};
      return res.json();
    },
    enabled: Array.isArray(movies) && movies.length > 0,
  });

  const moviesWithRatings = useMemo(() => {
    if (!Array.isArray(movies)) return [];
    return movies.map((m: any) => {
      const stats = ratingMap ? (ratingMap[String(m.id)] as any) : null;
      return {
        ...m,
        ratingAvg: stats?.avg ?? null,
        ratingCount: stats?.count ?? 0,
      };
    });
  }, [movies, ratingMap]);

  const [forceRefresh, setForceRefresh] = useState(0);

  // Poll server for thumbnail updates every 2 seconds
  useEffect(() => {
    const checkThumbnailUpdates = async () => {
      try {
        const response = await fetch(`${API_BASE}/api/thumbnails`);
        if (response.ok) {
          const serverThumbnails = await response.json();
          const localThumbnails = JSON.parse(localStorage.getItem("customThumbnails") || "{}");
          
          // Check if there are any updates
          let hasUpdates = false;
          Object.keys(serverThumbnails).forEach(movieId => {
            if (serverThumbnails[movieId] !== localThumbnails[movieId]) {
              localThumbnails[movieId] = serverThumbnails[movieId];
              hasUpdates = true;
            }
          });
          
          if (hasUpdates) {
            localStorage.setItem("customThumbnails", JSON.stringify(localThumbnails));
            setForceRefresh(prev => prev + 1); // Force re-render
          }
        }
      } catch (error) {
        console.error('Failed to check thumbnail updates:', error);
      }
    };

    const interval = setInterval(checkThumbnailUpdates, 2000);
    
    // Initial check
    checkThumbnailUpdates();

    return () => clearInterval(interval);
  }, [API_BASE]);

  const mapped = useMemo(() => (moviesWithRatings as any[]).map((m, index) => ({
    id: String(m.id),
    title: m.title,
    poster: generateMovieThumbnail(m, index, API_BASE),
    rating: Number(m.ratingAvg ?? m.rating ?? 0),
    year: m.year ? String(m.year) : "",
    category: m.category || undefined,
    trailer: m.trailer || m.trailerUrl || m.trailerShort || m.trailerUrlShort || undefined,
    views: getMovieViews(String(m.id)), // Use dynamic view count from localStorage
    trending: index < 5, // First 5 movies are trending
  })), [moviesWithRatings, forceRefresh]);

  // Track mylist changes to re-render when toggled elsewhere
  const [mylistTick, setMylistTick] = useState(0);
  const [viewTick, setViewTick] = useState(0);
  
  useEffect(() => {
    const onChange = () => setMylistTick((t) => t + 1);
    window.addEventListener("storage", onChange);
    window.addEventListener("mylist:changed", onChange as EventListener);
    return () => {
      window.removeEventListener("storage", onChange);
      window.removeEventListener("mylist:changed", onChange as EventListener);
    };
  }, []);

  // Listen for view updates
  useEffect(() => {
    const onViewUpdate = () => setViewTick((t) => t + 1);
    window.addEventListener("movieView:updated", onViewUpdate as EventListener);
    return () => {
      window.removeEventListener("movieView:updated", onViewUpdate as EventListener);
    };
  }, []);

  // Recalculate mapped data when views change
  const mappedWithViews = useMemo(() => {
    return (moviesWithRatings as any[]).map((m, index) => ({
      id: String(m.id),
      title: m.title,
      poster: generateMovieThumbnail(m, index, API_BASE),
      rating: Number(m.ratingAvg ?? m.rating ?? 0),
      year: m.year ? String(m.year) : "",
      category: m.category || undefined,
      trailer: m.trailer || m.trailerUrl || m.trailerShort || m.trailerUrlShort || undefined,
      views: getMovieViews(String(m.id)), // Use dynamic view count from localStorage
      trending: index < 5, // First 5 movies are trending
    }));
  }, [moviesWithRatings, forceRefresh, viewTick]);

  const myListIds = useMemo(() => {
    try {
      // Get saved movies from myList
      const raw = localStorage.getItem("myList");
      let savedIds = new Set<string>();
      if (raw) {
        const arr = JSON.parse(raw) as { id: string }[];
        savedIds = new Set<string>((Array.isArray(arr) ? arr : []).map((x) => String(x.id)));
      }
      
      // Add movies with custom thumbnails (uploaded movies)
      const customThumbnails = JSON.parse(localStorage.getItem("customThumbnails") || "{}");
      Object.keys(customThumbnails).forEach(movieId => {
        savedIds.add(movieId);
      });
      
      return savedIds;
    } catch {
      return new Set<string>();
    }
  }, [mylistTick, forceRefresh]);

  const filteredBySearch = useMemo(() => {
    const query = normalizeText(q);
    if (!query) return mappedWithViews;
    const terms = query.split(" ").filter(Boolean);
    return mappedWithViews.filter((m) => {
      const hay = normalizeText(`${m.title} ${(m.category || "")} ${(m.year || "")}`);
      return terms.every((t) => hay.includes(t));
    });
  }, [mappedWithViews, q]);

  const groupedByCategory = useMemo(() => {
    const groups: Record<string, typeof mappedWithViews> = {} as any;
    const labelByKey: Record<string, string> = {};

    for (const m of mappedWithViews) {
      const raw = (m.category || "Uncategorized");
      const key = normalizeText(raw) || "uncategorized";
      if (!labelByKey[key]) labelByKey[key] = raw;
      const label = labelByKey[key];
      if (!groups[label]) groups[label] = [] as any;
      groups[label].push(m);
    }
    return groups;
  }, [mappedWithViews]);

  const uniqueCategories = useMemo(() => Object.keys(groupedByCategory), [groupedByCategory]);

  const onSelectCategory = (cat?: string) => {
    navigate(cat ? `/movies?category=${encodeURIComponent(cat)}` : "/movies");
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      {/* Above-the-Fold Banner Ad - Top Placement */}
      <div className="w-full max-w-7xl mx-auto px-2 sm:px-3 md:px-4 lg:px-6 xl:px-8 mt-2 sm:mt-3 md:mt-4">
        <ResponsiveAd placement="top" />
      </div>
      
      
      <div className="relative">
        <RainEffect drops={140} speed={1} opacity={0.45} className="home-rain-layer transition-opacity duration-300" />
        <SunlightEffect rays={18} opacity={0.35} className="home-sun-layer transition-opacity duration-300" />
        <div className="relative z-10">
          <HeroBanner />
        </div>
      </div>

      <div className="container mx-auto px-2 sm:px-3 md:px-4 lg:px-6 xl:px-8 py-2 sm:py-3 md:py-4 lg:py-6">
        <div className="flex flex-col lg:flex-row gap-3 sm:gap-4 lg:gap-6 relative lg:pr-72 xl:pr-80 2xl:pr-80">
          {/* Main Content */}
          <div className="flex-1 space-y-4 sm:space-y-6 lg:space-y-8 pb-20 lg:pb-0">
            {/* Movie Slideshow - Only on main homepage */}
            {!isLoading && !isError && movies.length > 0 && isMainHomepage && (
              <div className="w-full">
                <MovieSlideshow movies={mappedWithViews} autoPlay={true} interval={5000} />
              </div>
            )}

        {isLoading ? (
          <div className="space-y-6 sm:space-y-8 lg:space-y-10">
            {["Trending", "New releases", "Recommended"].map((section) => (
              <div key={section} className="animate-pulse">
                <div className="h-5 w-24 sm:h-6 sm:w-32 md:h-6 md:w-40 bg-white/10 rounded mb-3 sm:mb-4" />
                <div className="flex space-x-2 sm:space-x-3 md:space-x-4 overflow-hidden">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="flex-shrink-0 w-28 sm:w-36 md:w-44 lg:w-48 xl:w-56">
                      <div className="aspect-[2/3] rounded-lg bg-white/10" />
                      <div className="h-2.5 w-4/5 bg-white/10 rounded mt-2 sm:mt-3" />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : isError ? (
          <div className="text-center text-destructive py-12">Failed to load movies</div>
        ) : (
          <>
            {/* My List view */}
            {mylistParam ? (
              <>
                <div className="flex items-center justify-between px-4 mb-6">
                  <div>
                    <h2 className="text-xl md:text-2xl font-semibold">My Collection</h2>
                    <p className="text-sm text-muted-foreground">Your saved movies and uploaded content</p>
                  </div>
                  <span className="text-sm text-muted-foreground">{mappedWithViews.filter((m) => myListIds.has(m.id)).length} items</span>
                </div>
                <AgasobanuyeList movies={mappedWithViews.filter((m) => myListIds.has(m.id))} />
              </>
            ) : (
            <>
            {/* Search results view */}
            {q ? (
              <>
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 px-2 sm:px-3 md:px-4 lg:px-0">
                  <h2 className="text-base sm:text-lg md:text-xl lg:text-2xl font-semibold">Search results for "{q}"</h2>
                  <span className="text-xs sm:text-sm text-muted-foreground">{filteredBySearch.length} results</span>
                </div>
                <EnhancedMovieCarousel title="" movies={filteredBySearch} insertAdsEvery={6} showTradingControls={true} />
              </>
            ) : (
              <>
                {/* Category strip (glassmorphism) */}
                <div className="px-2 sm:px-3 md:px-4 lg:px-0">
                  <div className="flex flex-wrap gap-1.5 sm:gap-2 rounded-xl border border-white/10 bg-white/5 backdrop-blur-xl p-2 sm:p-3 shadow-[0_8px_30px_rgba(0,0,0,0.12)]">
                    <button
                      onClick={() => onSelectCategory(undefined)}
                      className={`px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg border transition-all duration-200 text-xs sm:text-sm ${
                        !categoryParam
                          ? "text-cinema-blue border-cinema-blue/40 bg-white/5 shadow-[0_0_14px_rgba(56,189,248,0.25)]"
                          : "text-foreground border-white/10 hover:border-cinema-blue/30 hover:shadow-[0_0_10px_rgba(56,189,248,0.2)] bg-white/5"
                      }`}
                    >
                      All
                    </button>
                    {uniqueCategories.map((cat) => (
                      <button
                        key={cat}
                        onClick={() => onSelectCategory(cat)}
                        className={`px-2 sm:px-3 py-1.5 sm:py-2 rounded-lg border transition-all duration-200 text-xs sm:text-sm ${
                          categoryParam && cat.toLowerCase() === categoryParam
                            ? "text-cinema-blue border-cinema-blue/40 bg-white/5 shadow-[0_0_14px_rgba(56,189,248,0.25)]"
                            : "text-foreground border-white/10 hover:border-cinema-blue/30 hover:shadow-[0_0_10px_rgba(56,189,248,0.2)] bg-white/5"
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                {/* If a category is selected, show that category only */}
                {categoryParam ? (
                  <EnhancedMovieCarousel
                    title={(uniqueCategories.find((c) => c.toLowerCase() === categoryParam) || "Category")}
                    movies={mapped.filter((m) => (m.category || "").toLowerCase() === categoryParam)}
                    insertAdsEvery={6}
                    showTradingControls={true}
                  />
                ) : (
                  // Otherwise show grouped carousels with in-article ads
                  uniqueCategories.map((cat, index) => (
                    <React.Fragment key={cat}>
                      <EnhancedMovieCarousel 
                        title={cat} 
                        movies={groupedByCategory[cat]} 
                        insertAdsEvery={6} 
                        showTradingControls={true} 
                      />
                      {/* In-article ad after every 2nd category */}
                      {(index + 1) % 2 === 0 && (
                        <div className="px-4">
                          <ResponsiveAd placement="in-content" className="my-8" />
                        </div>
                      )}
                    </React.Fragment>
                  ))
                )}
              </>
            )}
            </>
            )}
          </>
        )}
          </div>

          {/* Sidebar Ad - Fixed positioning */}
          <div className="hidden lg:block lg:w-56 xl:w-60 2xl:w-64 lg:fixed lg:right-4 lg:top-24 h-fit">
            <div className="space-y-4">
              <ResponsiveAd placement="sidebar" className="w-full" />
              {/* Additional sidebar content can go here */}
            </div>
          </div>
          
          {/* Mobile Sidebar - Bottom sticky ad */}
          <div className="lg:hidden fixed bottom-0 left-0 right-0 z-50 bg-background/95 backdrop-blur-sm border-t border-border">
            <div className="p-1">
              <ResponsiveAd placement="mobile-banner" className="w-full max-w-xs mx-auto" />
            </div>
          </div>
        </div>
      </div>

      {/* Footer Banner Ad */}
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-8">
        <ResponsiveAd placement="footer" />
      </div>
      
      {/* Mobile Sticky Ad - Only visible on mobile */}
      <div className="lg:hidden pb-16">
        {/* Space reserved for bottom ad */}
      </div>

      <Footer />
    </div>
  );
};

export default Home;
