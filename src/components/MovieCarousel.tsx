import { useEffect, useRef, useState } from "react";
import { motion, useScroll, useTransform } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "./ui/button";
import MovieCard from "./MovieCard";

interface Movie {
  id: string;
  title: string;
  poster: string;
  rating: number;
  year: string;
  duration?: string;
  category?: string;
}

interface MovieCarouselProps {
  title: string;
  movies: Movie[];
  insertAdsEvery?: number; // optional: insert an ad card every N items
}

const MovieCarousel = ({ title, movies, insertAdsEvery }: MovieCarouselProps) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [isHovering, setIsHovering] = useState(false);
  const { scrollXProgress } = useScroll({ container: scrollRef });

  const scroll = (direction: "left" | "right") => {
    if (!scrollRef.current) return;
    const viewport = scrollRef.current.clientWidth;
    const scrollAmount = Math.max(360, Math.floor(viewport * 0.8));
    const newScrollLeft = scrollRef.current.scrollLeft + (direction === "left" ? -scrollAmount : scrollAmount);
    scrollRef.current.scrollTo({ left: newScrollLeft, behavior: "smooth" });
  };

  // Auto slide every 5s; pause on hover or while user is actively scrolling
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    let userScrolling = false;
    let lastPos = el.scrollLeft;
    const onScroll = () => {
      userScrolling = true;
      lastPos = el.scrollLeft;
      clearTimeout(scrollTimeout);
      scrollTimeout = window.setTimeout(() => { userScrolling = false; }, 1200);
    };
    el.addEventListener("scroll", onScroll, { passive: true });

    let scrollTimeout = 0 as unknown as number;
    const interval = window.setInterval(() => {
      if (isHovering || userScrolling) return;
      // loop to start when near end
      const nearEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 16;
      if (nearEnd) {
        el.scrollTo({ left: 0, behavior: "smooth" });
      } else {
        scroll("right");
      }
    }, 5000);

    return () => {
      el.removeEventListener("scroll", onScroll as any);
      clearInterval(interval);
      clearTimeout(scrollTimeout);
    };
  }, [isHovering]);

  const items: Array<{ type: 'movie'; data: Movie } | { type: 'ad'; key: string }> = [];
  for (let i = 0; i < movies.length; i++) {
    items.push({ type: 'movie', data: movies[i] });
    if (insertAdsEvery && insertAdsEvery > 0 && (i + 1) % insertAdsEvery === 0 && i !== movies.length - 1) {
      items.push({ type: 'ad', key: `ad-${i}` });
    }
  }

  return (
    <div className="mb-12">
      <div className="flex items-center justify-between mb-4 px-4">
        <h2 className="text-2xl md:text-3xl font-bold text-white">{title}</h2>
        <div className="flex space-x-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => scroll("left")}
            className="hover:bg-white/10"
            aria-label="Scroll left"
          >
            <ChevronLeft className="h-6 w-6" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => scroll("right")}
            className="hover:bg-white/10"
            aria-label="Scroll right"
          >
            <ChevronRight className="h-6 w-6" />
          </Button>
        </div>
      </div>

      <div
        ref={scrollRef}
        className="flex space-x-4 overflow-x-auto hide-scrollbar px-4 pb-4 snap-x snap-mandatory"
        style={{ scrollbarWidth: "none", WebkitOverflowScrolling: "touch" as any }}
        onMouseEnter={() => setIsHovering(true)}
        onMouseLeave={() => setIsHovering(false)}
      >
        {items.map((item, idx) => {
          const amplitude = (idx % 2 === 0 ? 12 : -12);
          const y = useTransform(scrollXProgress, [0, 1], [0, amplitude]);
          return item.type === 'movie' ? (
            <motion.div
              key={item.data.id}
              className="flex-shrink-0 w-36 sm:w-40 md:w-44 lg:w-48 snap-start"
              style={{ y }}
              initial={{ opacity: 0, scale: 0.85 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.35 }}
            >
              <MovieCard {...item.data} />
            </motion.div>
          ) : (
            <div key={item.key} className="flex-shrink-0 w-36 sm:w-40 md:w-44 lg:w-48 snap-start">
              <div className="h-full w-full flex items-center justify-center border border-border rounded-md bg-secondary/30">
                <span className="text-xs text-muted-foreground">Ad</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default MovieCarousel;
