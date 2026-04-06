import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, ChevronRight, Play, Info, Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { getMovieViews } from "@/utils/movieUtils";
import { API_BASE } from "@/config/api";

interface MovieSlideshowProps {
  movies: any[];
  autoPlay?: boolean;
  interval?: number;
}


// Custom thumbnail checking function
const getCustomThumbnail = (movieId: string): string | null => {
  try {
    const customThumbnails = JSON.parse(localStorage.getItem("customThumbnails") || "{}");
    return customThumbnails[movieId] || null;
  } catch {
    return null;
  }
};

const MovieSlideshow = ({ movies, autoPlay = true, interval = 5000 }: MovieSlideshowProps) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false); // Start unpaused for auto-play
  const [progress, setProgress] = useState(0);
  const [forceRefresh, setForceRefresh] = useState(0);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const progressRef = useRef<NodeJS.Timeout | null>(null);

  // Filter movies with valid data and take top featured movies
  const featuredMovies = movies
    .filter(movie => movie.title && (movie.posterUrl || movie.id))
    .slice(0, 8); // Take top 8 movies for slideshow

  useEffect(() => {
    if (featuredMovies.length === 0) return;

    if (autoPlay && !isPaused) {
      // Auto-play interval
      intervalRef.current = setInterval(() => {
        setCurrentIndex((prev) => (prev + 1) % featuredMovies.length);
        setProgress(0);
      }, interval);

      // Progress bar animation
      progressRef.current = setInterval(() => {
        setProgress((prev) => {
          if (prev >= 100) return 0;
          return prev + (100 / (interval / 100));
        });
      }, 100);
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (progressRef.current) clearInterval(progressRef.current);
    }

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (progressRef.current) clearInterval(progressRef.current);
    };
  }, [autoPlay, isPaused, interval, featuredMovies.length]);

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
  }, []);

  const goToSlide = (index: number) => {
    setCurrentIndex(index);
    setProgress(0);
  };

  const goToPrevious = () => {
    setCurrentIndex((prev) => (prev - 1 + featuredMovies.length) % featuredMovies.length);
    setProgress(0);
  };

  const goToNext = () => {
    setCurrentIndex((prev) => (prev + 1) % featuredMovies.length);
    setProgress(0);
  };

  const handleMouseEnter = () => {
    setIsPaused(true);
  };

  const handleMouseLeave = () => {
    setIsPaused(false);
  };

  if (featuredMovies.length === 0) {
    return (
      <div className="relative w-full h-[400px] md:h-[500px] lg:h-[600px] bg-gradient-to-br from-cinema-blue/20 to-cinema-purple/20 rounded-lg overflow-hidden">
        <div className="flex items-center justify-center h-full">
          <p className="text-muted-foreground">No featured movies available</p>
        </div>
      </div>
    );
  }

  const currentMovie = featuredMovies[currentIndex];

  return (
    <div 
      className="relative w-full h-[300px] md:h-[380px] lg:h-[460px] bg-black rounded-lg overflow-hidden group"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {/* Slideshow Container */}
      <AnimatePresence mode="wait">
        <motion.div
          key={currentIndex}
          initial={{ opacity: 0, scale: 1.1 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.9 }}
          transition={{ duration: 0.8, ease: "easeInOut" }}
          className="absolute inset-0"
        >
          {/* Movie Background */}
          <div className="absolute inset-0">
            <img
              src={
                getCustomThumbnail(currentMovie.id) ||
                (currentMovie.posterUrl 
                  ? `${API_BASE}${currentMovie.posterUrl}`
                  : `https://picsum.photos/seed/${currentMovie.title}-slideshow/1920/1080.jpg`)
              }
              alt={currentMovie.title}
              className="w-full h-full object-cover"
            />
            {/* Gradient Overlay */}
            <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/50 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
            
            {/* Movie Title Overlay on Thumbnail */}
            <div className="absolute bottom-0 left-0 right-0 p-4 md:p-5 bg-gradient-to-t from-black/90 to-transparent">
              <h2 className="text-xl md:text-2xl font-bold text-white mb-1.5">
                {currentMovie.title}
              </h2>
              <div className="flex items-center gap-3 text-white/80 text-sm">
                {currentMovie.year && <span>{currentMovie.year}</span>}
                {currentMovie.category && (
                  <span className="px-2 py-1 bg-white/20 backdrop-blur-sm rounded-full text-xs">
                    {currentMovie.category}
                  </span>
                )}
                {currentMovie.rating && (
                  <div className="flex items-center gap-1">
                    <Star className="w-3 h-3 fill-yellow-400 text-yellow-400" />
                    <span>{currentMovie.rating}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Movie Content */}
          <div className="relative h-full flex items-center">
            <div className="container mx-auto px-4">
              <div className="max-w-2xl">
                <motion.div
                  initial={{ opacity: 0, x: -50 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.3, duration: 0.8 }}
                  className="space-y-4"
                >
                  {/* Movie Title */}
                  <h1 className="text-2xl md:text-4xl lg:text-5xl font-bold text-white leading-tight">
                    {currentMovie.title}
                  </h1>

                  {/* Movie Metadata */}
                  <div className="flex flex-wrap items-center gap-4 text-white/80">
                    {currentMovie.year && (
                      <span className="text-base md:text-lg">{currentMovie.year}</span>
                    )}
                    {currentMovie.category && (
                      <span className="px-3 py-1 bg-white/20 backdrop-blur-sm rounded-full text-sm">
                        {currentMovie.category}
                      </span>
                    )}
                    {currentMovie.rating && (
                      <div className="flex items-center gap-1">
                        <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                        <span>{currentMovie.rating}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-1">
                      <span className="text-sm">{getMovieViews(String(currentMovie.id))} views</span>
                    </div>
                  </div>

                  {/* Description */}
                  {currentMovie.description && (
                    <p className="text-white/80 text-base md:text-lg line-clamp-3 max-w-xl">
                      {currentMovie.description}
                    </p>
                  )}

                  {/* Action Buttons */}
                  <div className="flex flex-wrap gap-3 pt-2 md:pt-4">
                    <Link to={`/watch/${currentMovie.id}`}>
                      <Button size="lg" className="bg-cinema-blue hover:bg-cinema-blue/90">
                        <Play className="w-5 h-5 mr-2" />
                        Watch Now
                      </Button>
                    </Link>
                    <Link to={`/movie/${currentMovie.id}`}>
                      <Button size="lg" variant="outline" className="border-white/20 text-white hover:bg-white/10">
                        <Info className="w-5 h-5 mr-2" />
                        More Info
                      </Button>
                    </Link>
                  </div>
                </motion.div>
              </div>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>

      {/* Navigation Controls */}
      <Button
        variant="ghost"
        size="icon"
        onClick={goToPrevious}
        className="absolute left-4 top-1/2 transform -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
      >
        <ChevronLeft className="w-6 h-6" />
      </Button>

      <Button
        variant="ghost"
        size="icon"
        onClick={goToNext}
        className="absolute right-4 top-1/2 transform -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
      >
        <ChevronRight className="w-6 h-6" />
      </Button>

      {/* Slide Indicators */}
      <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 flex items-center gap-2">
        {featuredMovies.map((_, index) => (
          <button
            key={index}
            onClick={() => goToSlide(index)}
            className="relative h-2 transition-all"
          >
            <div
              className={`w-8 h-2 rounded-full ${
                index === currentIndex 
                  ? 'bg-white' 
                  : 'bg-white/30 hover:bg-white/50'
              }`}
            />
            {index === currentIndex && autoPlay && !isPaused && (
              <div
                className="absolute top-0 left-0 h-2 bg-cinema-blue rounded-full transition-all"
                style={{ width: `${progress}%` }}
              />
            )}
          </button>
        ))}
      </div>

      {/* Pause Indicator */}
      {isPaused && (
        <div className="absolute top-4 right-4 bg-black/50 text-white px-3 py-1 rounded-full text-sm">
          Paused
        </div>
      )}
    </div>
  );
};

export default MovieSlideshow;
