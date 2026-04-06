import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence, useScroll, useTransform } from "framer-motion";
import { Play, Info, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "./ui/button";
import { useQuery } from "@tanstack/react-query";
import { API_BASE } from "@/config/api";
import { Link } from "react-router-dom";
import { getSocialMediaLinks, SOCIAL_MEDIA, SHARE_CONFIG } from "@/config/social";

interface HeroMovie {
  id: string;
  title: string;
  description?: string;
  backdrop: string;
  rating: number;
  year: string;
  duration?: string;
  trailer?: string;
}

const HeroBanner = () => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState(true);
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [bgLoaded, setBgLoaded] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [socialLinks, setSocialLinks] = useState(SOCIAL_MEDIA);
  const [canPreview] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    const mq = window.matchMedia ? window.matchMedia("(hover: hover) and (pointer: fine)") : null;
    return !!mq?.matches;
  });
  const [canWebShare] = useState<boolean>(() => typeof navigator !== "undefined" && !!navigator.share);
  const { scrollY } = useScroll();
  const parallaxY = useTransform(scrollY, [0, 600], [0, -60]);

  // Fetch social media settings
  useEffect(() => {
    getSocialMediaLinks().then(links => {
      setSocialLinks(links);
    }).catch(() => {
      setSocialLinks(SOCIAL_MEDIA);
    });
  }, []);

  useEffect(() => {
    let active = true;
    fetch(`${API_BASE}/movies`)
      .then(async (r) => {
        if (!r.ok) throw new Error("Failed to load movies");
        return r.json();
      })
      .then((rows) => {
        if (!active) return;
        setData(rows);
      })
      .catch(() => {})
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, []);

  const heroMovies: HeroMovie[] = useMemo(() => {
    const mapped = (data || []).map((m: any) => {
      const rawBackdrop = m.backdropUrl || m.posterUrl || "/placeholder.svg";
      const backdrop = typeof rawBackdrop === "string" && rawBackdrop.startsWith("/uploads")
        ? `${API_BASE}${rawBackdrop}`
        : rawBackdrop;
      const trailer = m.trailer || m.trailerUrl || m.trailerShort || m.trailerUrlShort || undefined;
      return {
        id: String(m.id),
        title: m.title,
        description: m.description || "No description available for this movie.",
        backdrop,
        rating: Number(m.rating || 0),
        year: m.year ? String(m.year) : "",
        duration: m.duration || undefined,
        trailer,
      } as HeroMovie;
    });
    // prefer last added first
    return mapped.slice(0, 6);
  }, [data]);

  const currentMovie = heroMovies[currentIndex] || {
    id: "0",
    title: "",
    backdrop: "/placeholder.svg",
    rating: 0,
    year: "",
  } as HeroMovie;

  useEffect(() => {
    setBgLoaded(false);
    const img = new Image();
    img.src = currentMovie.backdrop;
    img.onload = () => setBgLoaded(true);
  }, [currentMovie.backdrop]);

  // Start trailer preview after 2s hover on desktop-like devices only
  useEffect(() => {
    if (!canPreview || !currentMovie.trailer) {
      setPreviewing(false);
      return;
    }
    let t: number | undefined;
    if (hovered) {
      t = window.setTimeout(() => setPreviewing(true), 2000);
    } else {
      setPreviewing(false);
    }
    return () => {
      if (t) window.clearTimeout(t);
    };
  }, [hovered, canPreview, currentMovie.trailer, currentMovie.id]);

  // Auto-slide functionality
  useEffect(() => {
    if (!isAutoPlaying) return;

    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % heroMovies.length);
      setPreviewing(false);
    }, 7000);

    return () => clearInterval(interval);
  }, [isAutoPlaying]);

  const goToNext = () => {
    setCurrentIndex((prev) => (prev + 1) % heroMovies.length);
    setIsAutoPlaying(false);
    setPreviewing(false);
  };

  const goToPrevious = () => {
    setCurrentIndex((prev) => (prev - 1 + heroMovies.length) % heroMovies.length);
    setIsAutoPlaying(false);
    setPreviewing(false);
  };

  const goToSlide = (index: number) => {
    setCurrentIndex(index);
    setIsAutoPlaying(false);
    setPreviewing(false);
  };

  return (
    <div className="relative h-[85vh] w-full overflow-hidden" onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}>
      <AnimatePresence mode="wait">
        <motion.div
          key={currentIndex}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.7 }}
          className="absolute inset-0"
        >
          {/* Background Image with parallax and blur-to-sharp */}
          <motion.div style={{ y: parallaxY }} className="absolute inset-0 will-change-transform">
            <div
              className={`absolute inset-0 bg-cover bg-center transform transition-all duration-700 ${bgLoaded ? "opacity-100 blur-0 scale-100" : "opacity-0 blur-md scale-105"}`}
              style={{
                backgroundImage: `url(${currentMovie.backdrop})`,
                filter: "brightness(0.4)",
              }}
            />
            {currentMovie.trailer && (
              <>
                <motion.video
                  key={currentMovie.id}
                  src={currentMovie.trailer}
                  className="absolute inset-0 w-full h-full object-cover"
                  muted
                  playsInline
                  loop
                  autoPlay={previewing}
                  style={{ filter: "brightness(0.55)" }}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: previewing ? 1 : 0 }}
                  transition={{ duration: 0.4 }}
                />
                <motion.div
                  className="absolute left-4 bottom-4 px-2 py-1 text-xs rounded bg-black/60 border border-white/10"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: previewing ? 1 : 0, y: previewing ? 0 : 6 }}
                  transition={{ duration: 0.2 }}
                >
                  Trailer preview
                </motion.div>
              </>
            )}
          </motion.div>
          
          {/* Gradient Overlays */}
          <div className="absolute inset-0 bg-gradient-to-r from-black via-black/50 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-transparent" />

          {/* Content */}
          <div className="relative container mx-auto px-4 h-full flex items-center">
            <motion.div
              initial={{ opacity: 0, x: -50 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.2, duration: 0.6 }}
              className="max-w-2xl"
            >
              <motion.h1
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className="text-5xl md:text-7xl font-bold mb-4 bg-gradient-to-r from-white via-white to-cinema-blue bg-clip-text text-transparent"
              >
                {currentMovie.title}
              </motion.h1>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4 }}
                className="flex items-center space-x-4 mb-6"
              >
                <span className="px-3 py-1 bg-cinema-blue text-white text-sm font-semibold rounded">
                  {currentMovie.rating} ⭐
                </span>
                <span className="text-gray-300">{currentMovie.year}</span>
                <span className="text-gray-300">{currentMovie.duration}</span>
              </motion.div>

              <motion.p
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 }}
                className="text-lg text-gray-300 mb-8 line-clamp-3"
              >
                {currentMovie.description}
              </motion.p>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.6 }}
                className="flex space-x-4"
              >
                <Link to={`/watch/${currentMovie.id}`}>
                  <Button size="lg" className="bg-cinema-blue hover:bg-cinema-blue-glow text-white px-8">
                    <Play className="h-5 w-5 mr-2" />
                    Play Now
                  </Button>
                </Link>
                <Link to={`/movie/${currentMovie.id}`}>
                  <Button size="lg" variant="outline" className="border-white/20 hover:border-cinema-blue hover:bg-white/10">
                    <Info className="h-5 w-5 mr-2" />
                    More Info
                  </Button>
                </Link>
              </motion.div>

              <div className="mt-4">
                <div className="text-sm text-muted-foreground mb-2">Share directly to:</div>
                <div className="flex flex-wrap gap-2">
                  <a target="_blank" rel="noopener noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`🎬 Check out "${currentMovie?.title || "this movie"}" on ${SHARE_CONFIG.appName}!\n\n${SHARE_CONFIG.appUrl}/watch/${currentMovie?.id || ""}\n\nWatch now and enjoy! 🍿`)}`}>
                    <Button variant="outline" size="sm">
                      <span className="mr-2 inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#25D366] text-[10px] font-bold text-white">W</span>
                      WhatsApp
                    </Button>
                  </a>
                  <a target="_blank" rel="noopener noreferrer" href={`https://t.me/share/url?url=${encodeURIComponent(`${SHARE_CONFIG.appUrl}/watch/${currentMovie?.id || ""}`)}&text=${encodeURIComponent(`🎬 Check out "${currentMovie?.title || "this movie"}" on ${SHARE_CONFIG.appName}!`)}`}>
                    <Button variant="outline" size="sm">
                      <span className="mr-2 inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#26A5E4] text-[10px] font-bold text-white">T</span>
                      Telegram
                    </Button>
                  </a>
                  <a target="_blank" rel="noopener noreferrer" href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(`${SHARE_CONFIG.appUrl}/watch/${currentMovie?.id || ""}`)}&quote=${encodeURIComponent(`Check out "${currentMovie?.title || "this movie"}" on ${SHARE_CONFIG.appName}!`)}`}>
                    <Button variant="outline" size="sm">
                      <span className="mr-2 inline-flex items-center justify-center w-4 h-4 rounded-full bg-[#1877F2] text-[10px] font-bold text-white">f</span>
                      Facebook
                    </Button>
                  </a>
                  <a target="_blank" rel="noopener noreferrer" href={`https://twitter.com/intent/tweet?url=${encodeURIComponent(`${SHARE_CONFIG.appUrl}/watch/${currentMovie?.id || ""}`)}&text=${encodeURIComponent(`🎬 Check out "${currentMovie?.title || "this movie"}" on ${SHARE_CONFIG.appName}!`)}`}>
                    <Button variant="outline" size="sm">
                      <span className="mr-2 inline-flex items-center justify-center w-4 h-4 rounded-full bg-black text-[10px] font-bold text-white">X</span>
                      Twitter
                    </Button>
                  </a>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(`${SHARE_CONFIG.appUrl}/watch/${currentMovie?.id || ""}`);
                        setCopied(true);
                        setTimeout(() => setCopied(false), 1500);
                      } catch {}
                    }}
                  >
                    {copied ? "Copied!" : "Copy link"}
                  </Button>
                  {canWebShare && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={async () => {
                        try {
                          await navigator.share({ 
                            title: currentMovie?.title || SHARE_CONFIG.appName, 
                            text: `Check out "${currentMovie?.title || "this movie"}" on ${SHARE_CONFIG.appName}!`,
                            url: `${SHARE_CONFIG.appUrl}/watch/${currentMovie?.id || ""}` 
                          });
                        } catch {}
                      }}
                    >
                      Share
                    </Button>
                  )}
                </div>
              </div>
            </motion.div>
          </div>
        </motion.div>
      </AnimatePresence>

      {/* Navigation Arrows */}
      <Button
        variant="ghost"
        size="icon"
        className="absolute left-4 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-cinema-blue/50 backdrop-blur-sm"
        onClick={goToPrevious}
      >
        <ChevronLeft className="h-8 w-8" />
      </Button>
      <Button
        variant="ghost"
        size="icon"
        className="absolute right-4 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-cinema-blue/50 backdrop-blur-sm"
        onClick={goToNext}
      >
        <ChevronRight className="h-8 w-8" />
      </Button>

      {/* Slide Indicators */}
      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex space-x-2">
        {heroMovies.map((_, index) => (
          <button
            key={index}
            onClick={() => goToSlide(index)}
            className={`h-1 rounded-full transition-all duration-300 ${
              index === currentIndex 
                ? "w-12 bg-cinema-blue" 
                : "w-8 bg-white/30 hover:bg-white/50"
            }`}
          />
        ))}
      </div>
    </div>
  );
};

export default HeroBanner;
