import { useRef } from "react";
import { motion } from "framer-motion";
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
}

const MovieCarousel = ({ title, movies }: MovieCarouselProps) => {
  const scrollRef = useRef<HTMLDivElement>(null);

  const scroll = (direction: "left" | "right") => {
    if (!scrollRef.current) return;
    
    const scrollAmount = 400;
    const newScrollLeft = scrollRef.current.scrollLeft + (direction === "left" ? -scrollAmount : scrollAmount);
    
    scrollRef.current.scrollTo({
      left: newScrollLeft,
      behavior: "smooth"
    });
  };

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
          >
            <ChevronLeft className="h-6 w-6" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => scroll("right")}
            className="hover:bg-white/10"
          >
            <ChevronRight className="h-6 w-6" />
          </Button>
        </div>
      </div>

      <div 
        ref={scrollRef}
        className="flex space-x-4 overflow-x-auto hide-scrollbar px-4 pb-4"
        style={{ scrollbarWidth: "none" }}
      >
        {movies.map((movie) => (
          <motion.div
            key={movie.id}
            className="flex-shrink-0 w-48 md:w-56"
            initial={{ opacity: 0, scale: 0.8 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.3 }}
          >
            <MovieCard {...movie} />
          </motion.div>
        ))}
      </div>
    </div>
  );
};

export default MovieCarousel;
