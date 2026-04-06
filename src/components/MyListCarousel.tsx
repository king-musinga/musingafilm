import { useEffect, useRef, useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, ChevronRight, Heart, Upload } from "lucide-react";
import { Button } from "./ui/button";
import EnhancedMovieCard from "./EnhancedMovieCard";

interface Movie {
  id: string;
  title: string;
  poster: string;
  rating: number;
  year: string;
  duration?: string;
  category?: string;
  trailer?: string;
  views?: number;
  trending?: boolean;
}

interface MyListCarouselProps {
  movies: Movie[];
  showTradingControls?: boolean;
}

const MyListCarousel = ({ 
  movies, 
  showTradingControls = false
}: MyListCarouselProps) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [isHovering, setIsHovering] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);

  // Check if movie has custom thumbnail (uploaded)
  const isUploadedMovie = (movieId: string): boolean => {
    try {
      const customThumbnails = JSON.parse(localStorage.getItem("customThumbnails") || "{}");
      return !!customThumbnails[movieId];
    } catch {
      return false;
    }
  };
  
  // Group movies by first letter
  const moviesByLetter = useCallback(() => {
    const grouped: Record<string, Movie[]> = {};
    
    movies.forEach(movie => {
      const firstLetter = movie.title.charAt(0).toUpperCase();
      if (!grouped[firstLetter]) {
        grouped[firstLetter] = [];
      }
      grouped[firstLetter].push(movie);
    });
    
    // Sort movies within each letter group alphabetically
    Object.keys(grouped).forEach(letter => {
      grouped[letter].sort((a, b) => a.title.localeCompare(b.title));
    });
    
    // Sort letters alphabetically
    const sortedGroups: Record<string, Movie[]> = {};
    Object.keys(grouped).sort().forEach(letter => {
      sortedGroups[letter] = grouped[letter];
    });
    
    return sortedGroups;
  }, [movies]);

  const groupedMovies = moviesByLetter();
  const letters = Object.keys(groupedMovies);

  const scroll = useCallback((direction: "left" | "right") => {
    if (!scrollRef.current) return;
    const viewport = scrollRef.current.clientWidth;
    const cardWidth = 176; // lg:w-44 = 11rem = 176px
    const gap = 16; // gap-4 = 1rem = 16px
    const scrollAmount = (cardWidth + gap) * 3; // Scroll 3 cards at a time

    scrollRef.current.scrollBy({
      left: direction === "left" ? -scrollAmount : scrollAmount,
      behavior: "smooth"
    });
  }, []);

  if (movies.length === 0) {
    return (
      <div className="text-center py-12">
        <Heart className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
        <p className="text-muted-foreground">Your list is empty</p>
        <p className="text-sm text-muted-foreground mt-2">Add movies to your list to see them here</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {letters.map((letter, letterIndex) => (
        <motion.div
          key={letter}
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: letterIndex * 0.1 }}
          className="space-y-4"
        >
          {/* Letter Header */}
          <div className="flex items-center gap-4 px-4">
            <div className="flex items-center justify-center w-12 h-12 rounded-full bg-gradient-to-r from-cinema-blue to-cinema-purple text-white text-xl font-bold">
              {letter}
            </div>
            <div className="flex-1">
              <h3 className="text-lg font-semibold">{letter}</h3>
              <div className="flex items-center gap-2">
                <p className="text-sm text-muted-foreground">
                  {groupedMovies[letter].length} movie{groupedMovies[letter].length !== 1 ? 's' : ''}
                </p>
                {groupedMovies[letter].some(movie => isUploadedMovie(movie.id)) && (
                  <div className="flex items-center gap-1 text-xs bg-green-100 dark:bg-green-900 text-green-800 dark:text-green-200 px-2 py-1 rounded-full">
                    <Upload className="w-3 h-3" />
                    <span>Uploaded</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Movies for this letter */}
          <div className="relative">
            <div
              ref={scrollRef}
              className="flex gap-4 overflow-x-auto scrollbar-hide scroll-smooth"
              onMouseEnter={() => setIsHovering(true)}
              onMouseLeave={() => setIsHovering(false)}
            >
              <AnimatePresence>
                {groupedMovies[letter].map((movie, index) => (
                  <motion.div
                    key={`${movie.id}-${letter}`}
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.9 }}
                    transition={{ delay: index * 0.05 }}
                    className="flex-shrink-0 w-28 xs:w-32 sm:w-36 md:w-40 lg:w-44"
                  >
                    <EnhancedMovieCard
                      {...movie}
                      enableTrading={showTradingControls}
                    />
                  </motion.div>
                ))}
              </AnimatePresence>
            </div>

            {/* Navigation arrows for this letter section */}
            {groupedMovies[letter].length > 4 && (
              <>
                <Button
                  variant="outline"
                  size="icon"
                  className="absolute left-2 top-1/2 -translate-y-1/2 bg-background/80 backdrop-blur-sm border-white/20 hover:bg-background/90 transition-all duration-200 opacity-0 hover:opacity-100"
                  onClick={() => scroll("left")}
                >
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <Button
                  variant="outline"
                  size="icon"
                  className="absolute right-2 top-1/2 -translate-y-1/2 bg-background/80 backdrop-blur-sm border-white/20 hover:bg-background/90 transition-all duration-200 opacity-0 hover:opacity-100"
                  onClick={() => scroll("right")}
                >
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </>
            )}
          </div>
        </motion.div>
      ))}
    </div>
  );
};

export default MyListCarousel;
