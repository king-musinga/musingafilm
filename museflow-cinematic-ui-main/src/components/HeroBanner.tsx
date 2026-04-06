import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Play, Info, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "./ui/button";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import apiService, { Movie } from "@/services/api";

interface HeroMovie {
  id: string;
  title: string;
  description: string;
  backdrop: string;
  rating: number;
  year: string;
  duration: string;
}

const HeroBanner = () => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState(true);

  const { data: movies = [] } = useQuery({
    queryKey: ["movies"],
    queryFn: () => apiService.getMovies(),
  });

  const heroMovies: HeroMovie[] = useMemo(() => {
    const transform = (movie: Movie): HeroMovie => ({
      id: movie.id.toString(),
      title: movie.title,
      description: movie.description || "No description available for this movie.",
      backdrop: apiService.getThumbnailUrl(movie),
      rating: Number(movie.rating) || 0,
      year: movie.year?.toString() || "",
      duration: movie.duration || "",
    });

    return movies.slice(0, 6).map(transform);
  }, [movies]);

  const currentMovie = heroMovies[currentIndex];

  // Auto-slide functionality
  useEffect(() => {
    if (!isAutoPlaying || heroMovies.length <= 1) return;
    
    const interval = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % heroMovies.length);
    }, 7000);

    return () => clearInterval(interval);
  }, [isAutoPlaying, heroMovies.length]);

  const goToNext = () => {
    setCurrentIndex((prev) => (prev + 1) % heroMovies.length);
    setIsAutoPlaying(false);
  };

  const goToPrevious = () => {
    setCurrentIndex((prev) => (prev - 1 + heroMovies.length) % heroMovies.length);
    setIsAutoPlaying(false);
  };

  const goToSlide = (index: number) => {
    setCurrentIndex(index);
    setIsAutoPlaying(false);
  };

  if (!heroMovies || heroMovies.length === 0 || !currentMovie) {
    return (
      <div className="relative h-[85vh] w-full overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-cinema-dark to-cinema-black" />
      </div>
    );
  }

  return (
    <div className="relative h-[85vh] w-full overflow-hidden">
      <AnimatePresence mode="wait">
        <motion.div
          key={currentIndex}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.7 }}
          className="absolute inset-0"
        >
          {/* Background Image */}
          <div 
            className="absolute inset-0 bg-cover bg-center"
            style={{ 
              backgroundImage: `url(${currentMovie.backdrop})`,
              filter: "brightness(0.4)"
            }}
          />
          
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
