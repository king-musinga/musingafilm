import { useEffect, useRef, useState } from "react";
import { motion, useMotionValue, useReducedMotion, useSpring } from "framer-motion";
import { Play, Plus, Info, Star, Check } from "lucide-react";
import { Button } from "./ui/button";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { API_BASE } from "@/config/api";
import { alertError, alertSuccess } from "@/lib/sweetalert";

const MotionStar = motion(Star);

interface MovieCardProps {
  id: string;
  title: string;
  poster: string;
  rating: number;
  year: string;
  duration?: string;
  category?: string;
  trailer?: string; // optional short trailer url
}

const MovieCard = ({ id, title, poster, rating, year, duration, category, trailer }: MovieCardProps) => {
  // Tuning knobs
  const TILT_MAX_DEG = 10;        // tilt intensity (deg)
  const START_DELAY_MS = 400;     // delay before starting preview
  const PREVIEW_DURATION_MS = 3000; // how long the preview plays
  const reduceMotion = useReducedMotion();
  const [isHovered, setIsHovered] = useState(false);
  const [canPreview] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    const mq = window.matchMedia ? window.matchMedia("(hover: hover) and (pointer: fine)") : null;
    return !!mq?.matches; // desktop-like devices
  });
  const cardRef = useRef<HTMLDivElement | null>(null);
  const mvX = useMotionValue(0);
  const mvY = useMotionValue(0);
  const rotateX = useSpring(mvY, { stiffness: 200, damping: 20 });
  const rotateY = useSpring(mvX, { stiffness: 200, damping: 20 });
  const [glare, setGlare] = useState({ x: 50, y: 50 });
  const trailerRef = useRef<HTMLVideoElement | null>(null);
  const startTimerRef = useRef<number | null>(null);
  const stopTimerRef = useRef<number | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);

  const queryClient = useQueryClient();
  const [savingRating, setSavingRating] = useState(false);
  const [hoverRating, setHoverRating] = useState<number | null>(null);

  const submitRating = async (value: number) => {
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

      await alertSuccess("Saved", "Your rating has been saved.");
      await queryClient.invalidateQueries({ queryKey: ["movie-ratings"] });
      await queryClient.invalidateQueries({ queryKey: ["movie-rating"] });
    } catch (e: any) {
      await alertError("Rating failed", e?.message);
    } finally {
      setSavingRating(false);
    }
  };

  const onMouseMove = (e: React.MouseEvent) => {
    if (!canPreview || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width; // 0..1
    const py = (e.clientY - rect.top) / rect.height; // 0..1
    const max = TILT_MAX_DEG; // deg
    mvY.set((0.5 - py) * max); // rotateX
    mvX.set((px - 0.5) * max); // rotateY
    setGlare({ x: Math.round(px * 100), y: Math.round(py * 100) });
  };

  const onMouseLeave = () => {
    setIsHovered(false);
    setPreviewing(false);
    mvX.set(0);
    mvY.set(0);
    if (startTimerRef.current) { window.clearTimeout(startTimerRef.current); startTimerRef.current = null; }
    if (stopTimerRef.current) { window.clearTimeout(stopTimerRef.current); stopTimerRef.current = null; }
    const v = trailerRef.current;
    if (v) {
      try { v.pause(); v.currentTime = 0; } catch {}
    }
  };
  const [inList, setInList] = useState<boolean>(() => {
    try {
      const raw = localStorage.getItem("myList");
      if (!raw) return false;
      const arr = JSON.parse(raw) as { id: string }[];
      return Array.isArray(arr) && arr.some((m) => m.id === id);
    } catch { return false; }
  });

  useEffect(() => {
    const onChange = () => {
      try {
        const raw = localStorage.getItem("myList");
        if (!raw) return setInList(false);
        const arr = JSON.parse(raw) as { id: string }[];
        setInList(Array.isArray(arr) && arr.some((m) => m.id === id));
      } catch {}
    };
    window.addEventListener("storage", onChange);
    window.addEventListener("mylist:changed", onChange as EventListener);
    return () => {
      window.removeEventListener("storage", onChange);
      window.removeEventListener("mylist:changed", onChange as EventListener);
    };
  }, [id]);

  const toggleMyList = () => {
    try {
      const raw = localStorage.getItem("myList");
      let list: MovieCardProps[] = [];
      if (raw) {
        try { list = JSON.parse(raw); } catch { list = []; }
      }
      const idx = list.findIndex((m) => m.id === id);
      if (idx >= 0) {
        list.splice(idx, 1);
        setInList(false);
      } else {
        list.unshift({ id, title, poster, rating, year, duration, category });
        setInList(true);
      }
      localStorage.setItem("myList", JSON.stringify(list));
      window.dispatchEvent(new CustomEvent("mylist:changed"));
    } catch {}
  };

  // Start trailer after a short delay, stop after duration
  useEffect(() => {
    if (!canPreview) return;
    if (isHovered) {
      if (startTimerRef.current) window.clearTimeout(startTimerRef.current);
      if (stopTimerRef.current) window.clearTimeout(stopTimerRef.current);
      startTimerRef.current = window.setTimeout(async () => {
        setPreviewing(true);
        const v = trailerRef.current;
        if (v) {
          try {
            const p = v.play();
            if (p && typeof (p as any).catch === "function") {
              (p as any).catch((err: any) => {
                if (err?.name === "AbortError") return;
              });
            }
          } catch {}
        }
        stopTimerRef.current = window.setTimeout(() => {
          setPreviewing(false);
          const vv = trailerRef.current;
          if (vv) { try { vv.pause(); } catch {} }
        }, PREVIEW_DURATION_MS);
      }, START_DELAY_MS);
    } else {
      // cleanup when not hovered
      if (startTimerRef.current) { window.clearTimeout(startTimerRef.current); startTimerRef.current = null; }
      if (stopTimerRef.current) { window.clearTimeout(stopTimerRef.current); stopTimerRef.current = null; }
      setPreviewing(false);
    }
    return () => {
      if (startTimerRef.current) { window.clearTimeout(startTimerRef.current); startTimerRef.current = null; }
      if (stopTimerRef.current) { window.clearTimeout(stopTimerRef.current); stopTimerRef.current = null; }
    };
  }, [isHovered, canPreview]);

  return (
    <motion.div
      className="group relative cursor-pointer"
      style={{ perspective: 1000 }}
      onHoverStart={() => { if (canPreview && !reduceMotion) setIsHovered(true); }}
      onHoverEnd={onMouseLeave}
      onMouseMove={onMouseMove}
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: "easeOut" }}
      whileTap={reduceMotion ? undefined : { scale: 0.985 }}
    >
      {/* Movie Poster */}
      <motion.div
        ref={cardRef}
        className="relative aspect-[2/3] overflow-hidden rounded-xl will-change-transform shadow-lg z-10 bg-white/5 ring-1 ring-white/10 group-hover:ring-cinema-blue/30"
        style={{
          rotateX: canPreview && !reduceMotion ? rotateX : 0,
          rotateY: canPreview && !reduceMotion ? rotateY : 0,
          scale: canPreview && isHovered && !reduceMotion ? 1.12 : 1,
          y: isHovered && !reduceMotion ? -10 : 0,
          boxShadow: isHovered ? "0 40px 90px -25px rgba(0,0,0,0.65)" : "0 14px 30px rgba(0,0,0,0.35)",
          transition: "box-shadow 220ms ease, transform 220ms ease",
          outline: previewing ? "2px solid rgba(56, 189, 248, 0.6)" : undefined,
          outlineOffset: previewing ? "0px" : undefined,
        }}
      >
        {/* Poster */}
        <motion.img
          src={poster}
          alt={title}
          className="w-full h-full object-cover"
          loading="lazy"
          onLoad={() => setImgLoaded(true)}
          animate={{
            opacity: imgLoaded ? 1 : 0,
            scale: canPreview && isHovered && !reduceMotion ? 1.08 : 1,
          }}
          transition={{ duration: 0.45, ease: "easeOut" }}
          onError={(e) => {
            // Fallback to placeholder if image fails to load
            const target = e.target as HTMLImageElement;
            if (!target.src.includes('picsum.photos')) {
              target.src = `https://picsum.photos/seed/${title}/300/450.jpg`;
            }
          }}
        />
        {/* Glass reflection following cursor */}
        <motion.div
          className="pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient( circle at ${glare.x}% ${glare.y}%, rgba(255,255,255,0.35), rgba(255,255,255,0.05) 40%, transparent 60%)`,
            mixBlendMode: "screen",
            opacity: canPreview && isHovered ? 0.35 : 0,
            transition: "opacity 200ms ease",
          }}
        />

        {/* Hover trailer preview (desktop only) */}
        {canPreview && isHovered && trailer && (
          <video
            ref={trailerRef}
            src={trailer}
            className="absolute inset-0 w-full h-full object-cover"
            muted
            playsInline
            preload="metadata"
          />
        )}
        {/* Border glow while previewing */}
        {previewing && (
          <div className="pointer-events-none absolute inset-0 rounded-xl ring-2 ring-cinema-blue/60 shadow-[0_0_40px_rgba(56,189,248,0.35)]" />
        )}
        
        {/* Gradient Overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

        {/* Movie Title (Always Visible) */}
        <div className="absolute bottom-0 left-0 right-0 p-1.5 sm:p-2 md:p-3 bg-gradient-to-t from-black/90 via-black/50 to-transparent">
          <h3 className="text-white font-semibold text-[10px] sm:text-xs md:text-sm line-clamp-1 group-hover:text-cinema-blue transition-colors">
            {title}
          </h3>
          <div className="flex items-center justify-between mt-0.5 sm:mt-1">
            <div className="flex items-center space-x-1 sm:space-x-1.5 md:space-x-2 text-[10px] sm:text-xs text-gray-300">
              <span className="text-[10px] sm:text-xs">{year}</span>
              {category && <span className="text-[10px] sm:text-xs">• {category}</span>}
            </div>
            <div className="flex items-center space-x-1">
              <MotionStar
                className="h-2 w-2 sm:h-2.5 sm:w-2.5 md:h-3 md:w-3 text-yellow-400 fill-yellow-400"
                animate={
                  reduceMotion
                    ? undefined
                    : isHovered
                      ? { rotate: [0, 12, -10, 0], scale: [1, 1.12, 1] }
                      : { rotate: 0, scale: 1 }
                }
                transition={{ duration: 0.55, ease: "easeOut" }}
              />
              <span className="text-[10px] sm:text-xs text-white font-medium">{rating.toFixed(1)}</span>
            </div>
          </div>
        </div>

        {/* Hover Actions */}
        <motion.div
          className="absolute inset-0 flex flex-col justify-end p-1.5 sm:p-2 md:p-3"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: isHovered ? 1 : 0, y: isHovered ? 0 : 20 }}
          transition={{ duration: 0.3 }}
        >
          <div className="space-y-1.5 sm:space-y-2 md:space-y-3">
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((v) => {
                const active = (hoverRating ?? 0) >= v;
                return (
                  <button
                    key={v}
                    type="button"
                    disabled={savingRating}
                    onMouseEnter={() => setHoverRating(v)}
                    onMouseLeave={() => setHoverRating(null)}
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      submitRating(v);
                    }}
                    className="p-0.5"
                    aria-label={`Rate ${v} star`}
                  >
                    <Star
                      className={`h-3 w-3 sm:h-4 sm:w-4 ${active ? "text-yellow-400 fill-yellow-400" : "text-white/70"}`}
                    />
                  </button>
                );
              })}
              <span className="ml-1 text-[10px] sm:text-xs text-white/80">Rate</span>
            </div>
            {category && (
              <span className="inline-block px-1 sm:px-1.5 py-0.5 text-[10px] sm:text-xs bg-cinema-blue/20 text-cinema-blue rounded-full w-fit">
                {category}
              </span>
            )}
            
            <div className="flex space-x-1 sm:space-x-1.5 md:space-x-2">
              <Link to={`/watch/${id}`} className="flex-1">
                <Button size="sm" className="w-full bg-cinema-blue hover:bg-cinema-blue-glow text-[10px] sm:text-xs h-7 sm:h-8 md:h-9">
                  <Play className="h-2.5 w-2.5 sm:h-3 sm:w-3 mr-1" />
                  Play
                </Button>
              </Link>
              <Button
                size="sm"
                variant={inList ? "default" : "outline"}
                className={inList ? "bg-cinema-blue hover:bg-cinema-blue-glow" : "border-white/20 hover:border-cinema-blue"} 
                onClick={toggleMyList}
                aria-pressed={inList}
                aria-label={inList ? "Remove from My List" : "Add to My List"}
                style={{ width: "32px sm:36px md:40px", height: "32px sm:36px md:40px" }}
              >
                {inList ? <Check className="h-3 w-3 sm:h-4 sm:w-4" /> : <Plus className="h-3 w-3 sm:h-4 sm:w-4" />}
              </Button>
              <Link to={`/movie/${id}`}>
                <Button size="sm" variant="outline" className="border-white/20 hover:border-cinema-blue" style={{ width: "32px sm:36px md:40px", height: "32px sm:36px md:40px" }}>
                  <Info className="h-3 w-3 sm:h-4 sm:w-4" />
                </Button>
              </Link>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </motion.div>
  );
};

export default MovieCard;
