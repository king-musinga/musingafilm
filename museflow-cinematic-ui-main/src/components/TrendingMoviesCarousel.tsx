import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Play, Plus } from "lucide-react";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "@/components/ui/carousel";
import { cn } from "@/lib/utils";

type TrendingMovie = {
  id: string;
  title: string;
  poster: string;
  year?: string;
  rating?: number;
  category?: string;
  previewUrl?: string;
  isNew?: boolean;
  isHD?: boolean;
  isTrending?: boolean;
};

function pickBadges(movie: TrendingMovie) {
  const badges: Array<{ key: string; label: string; className: string }> = [];
  if (movie.isTrending) badges.push({ key: "trending", label: "Trending", className: "bg-cinema-purple/25 text-cinema-purple border-cinema-purple/40" });
  if (movie.isNew) badges.push({ key: "new", label: "New", className: "bg-cinema-blue/25 text-cinema-blue border-cinema-blue/40" });
  if (movie.isHD) badges.push({ key: "hd", label: "HD", className: "bg-emerald-500/20 text-emerald-300 border-emerald-400/40" });
  return badges.slice(0, 3);
}

const TrendingMoviesCarousel = ({ title, movies }: { title: string; movies: TrendingMovie[] }) => {
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const normalizedMovies = useMemo(() => {
    return movies.map((m, idx) => ({
      ...m,
      isTrending: m.isTrending ?? idx < 5,
      isNew: m.isNew ?? idx % 3 === 0,
      isHD: m.isHD ?? true,
    }));
  }, [movies]);

  return (
    <motion.section
      className="px-4"
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-80px" }}
      transition={{ duration: 0.55, ease: "easeOut" }}
    >
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-2xl md:text-3xl font-bold text-white">{title}</h2>
      </div>

      <Carousel
        opts={{ align: "start", dragFree: true, containScroll: "trimSnaps" }}
        className="relative"
      >
        <CarouselContent className="-ml-4">
          {normalizedMovies.map((movie) => (
            <CarouselItem
              key={movie.id}
              className="pl-4 basis-[78%] sm:basis-[46%] md:basis-[30%] lg:basis-[22%]"
            >
              <TrendingMovieCard
                movie={movie}
                isHovered={hoveredId === movie.id}
                onHoverChange={(v) => setHoveredId(v ? movie.id : null)}
              />
            </CarouselItem>
          ))}
        </CarouselContent>

        <div className="hidden md:block">
          <CarouselPrevious className="-left-10 bg-cinema-darker/70 border-white/10 hover:bg-cinema-darker" />
          <CarouselNext className="-right-10 bg-cinema-darker/70 border-white/10 hover:bg-cinema-darker" />
        </div>
      </Carousel>
    </motion.section>
  );
};

function TrendingMovieCard({
  movie,
  isHovered,
  onHoverChange,
}: {
  movie: TrendingMovie;
  isHovered: boolean;
  onHoverChange: (v: boolean) => void;
}) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [previewProgress, setPreviewProgress] = useState(0);

  const stopPreview = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    try {
      v.pause();
      v.currentTime = 0;
    } catch {
      // ignore
    }
    setPreviewProgress(0);
  }, []);

  const tryPlayPreview = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    try {
      v.muted = true;
      v.playsInline = true;
      v.controls = false;
      v.disablePictureInPicture = true;
      const p = v.play();
      if (p && typeof (p as Promise<void>).catch === "function") {
        (p as Promise<void>).catch(() => undefined);
      }
    } catch {
      // ignore
    }
  }, []);

  const scrubPreview = useCallback((clientX: number) => {
    const v = videoRef.current;
    const el = cardRef.current;
    if (!v || !el) return;

    const rect = el.getBoundingClientRect();
    const px = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));

    const duration = Number.isFinite(v.duration) && v.duration > 0 ? v.duration : 5;
    const windowSeconds = Math.min(5, duration);
    const t = windowSeconds * px;

    try {
      v.currentTime = t;
    } catch {
      // ignore
    }

    setPreviewProgress(px);
  }, []);

  useEffect(() => {
    if (!movie.previewUrl) return;
    if (!isHovered) {
      stopPreview();
      return;
    }

    tryPlayPreview();
  }, [isHovered, movie.previewUrl, stopPreview, tryPlayPreview]);

  const onMouseMove = useCallback((e: React.MouseEvent) => {
    const el = cardRef.current;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;

    const rotY = (px - 0.5) * 14;
    const rotX = (0.5 - py) * 12;

    el.style.transform = `perspective(900px) rotateX(${rotX}deg) rotateY(${rotY}deg) translateZ(0)`;
  }, []);

  const onMouseLeave = useCallback(() => {
    const el = cardRef.current;
    if (el) el.style.transform = "perspective(900px) rotateX(0deg) rotateY(0deg) translateZ(0)";
    onHoverChange(false);
    stopPreview();
  }, [onHoverChange, stopPreview]);

  const onMouseEnter = useCallback(() => {
    onHoverChange(true);
    if (movie.previewUrl) {
      tryPlayPreview();
    }
  }, [movie.previewUrl, onHoverChange, tryPlayPreview]);

  const badges = pickBadges(movie);

  return (
    <div className="relative">
      <motion.div
        ref={cardRef}
        className={cn(
          "group relative overflow-hidden rounded-xl border border-white/10 bg-cinema-darker/40",
          "transition-shadow duration-300",
          isHovered ? "shadow-[0_30px_80px_-40px_rgba(59,130,246,0.55)]" : "shadow-none"
        )}
        style={{ transformStyle: "preserve-3d" }}
        onMouseEnter={onMouseEnter}
        onMouseLeave={onMouseLeave}
        onMouseMove={onMouseMove}
        onPointerMove={(e) => {
          if (!movie.previewUrl) return;
          scrubPreview(e.clientX);
        }}
      >
        <div className="relative aspect-[2/3] overflow-hidden">
          <img
            src={movie.poster}
            alt={movie.title}
            className="h-full w-full object-cover"
            loading="lazy"
          />

          {movie.previewUrl ? (
            <video
              ref={videoRef}
              className={cn(
                "absolute inset-0 h-full w-full object-cover",
                "opacity-0 transition-opacity duration-300",
                isHovered ? "opacity-100" : "opacity-0"
              )}
              src={movie.previewUrl}
              muted
              playsInline
              preload="auto"
              loop
              controls={false}
              disablePictureInPicture
              onLoadedMetadata={() => {
                if (isHovered) {
                  tryPlayPreview();
                }
              }}
            />
          ) : null}

          <div className="absolute inset-0 bg-gradient-to-t from-black via-black/40 to-transparent opacity-70" />

          <div className="absolute left-3 top-3 flex flex-wrap gap-2">
            {badges.map((b, i) => (
              <motion.span
                key={b.key}
                className={cn(
                  "inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold tracking-wide",
                  b.className
                )}
                initial={{ opacity: 0, y: -6 }}
                animate={{
                  opacity: 1,
                  y: 0,
                  scale: [1, 1.06, 1],
                }}
                transition={{
                  duration: 1.6,
                  repeat: Infinity,
                  repeatType: "mirror",
                  delay: i * 0.12,
                  ease: "easeInOut",
                }}
              >
                {b.label}
              </motion.span>
            ))}
          </div>

          <motion.div
            className="absolute inset-x-0 bottom-0 p-4"
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: isHovered ? 1 : 0, y: isHovered ? 0 : 18 }}
            transition={{ type: "spring", stiffness: 260, damping: 22 }}
          >
            <div className="mb-3">
              <div className="text-white font-bold text-lg leading-snug line-clamp-2">{movie.title}</div>
              <div className="mt-1 text-xs text-white/70">
                {movie.year ? movie.year : ""}
                {movie.category ? (movie.year ? ` • ${movie.category}` : movie.category) : ""}
              </div>
            </div>

            <div className="flex gap-2">
              <Link to={`/watch/${movie.id}`} className="flex-1">
                <Button size="sm" className="w-full bg-cinema-blue hover:bg-cinema-blue-glow">
                  <Play className="h-4 w-4 mr-1" />
                  Play
                </Button>
              </Link>
              <Button
                size="sm"
                variant="outline"
                className="border-white/20 bg-black/20 hover:bg-black/40"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                }}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </motion.div>

          {movie.previewUrl ? (
            <div className="absolute inset-x-0 bottom-0 h-1.5 bg-black/40">
              <div
                className="h-full bg-gradient-to-r from-cinema-blue to-cinema-purple"
                style={{ width: `${Math.round(previewProgress * 100)}%` }}
              />
            </div>
          ) : null}
        </div>
      </motion.div>
    </div>
  );
}

export default TrendingMoviesCarousel;
