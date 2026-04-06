import { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Link } from "react-router-dom";
import { Play, ChevronLeft, ChevronRight, Info } from "lucide-react";
import { Button } from "./ui/button";

interface SlideshowMovie {
  id: string;
  title: string;
  poster: string;
  description?: string;
  rating: number;
  year: string;
  duration: string;
  category: string;
}

interface TrendingSlideshowProps {
  movies: SlideshowMovie[];
}

const TrendingSlideshow = ({ movies }: TrendingSlideshowProps) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState(true);
  const touchStartXRef = useRef<number | null>(null);
  const touchLastXRef = useRef<number | null>(null);
  const AUTOPLAY_MS = 5000;

  const nextSlide = useCallback(() => {
    setCurrentIndex((prev) => (prev + 1) % movies.length);
  }, [movies.length]);

  const prevSlide = useCallback(() => {
    setCurrentIndex((prev) => (prev - 1 + movies.length) % movies.length);
  }, [movies.length]);

  // Auto-play functionality
  useEffect(() => {
    if (!isAutoPlaying || movies.length <= 1) return;

    const interval = setInterval(() => {
      nextSlide();
    }, AUTOPLAY_MS); // Change slide every 5 seconds

    return () => clearInterval(interval);
  }, [isAutoPlaying, movies.length, nextSlide]);

  useEffect(() => {
    if (movies.length <= 1) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as any)?.tagName ? String((e.target as any).tagName).toLowerCase() : "";
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        prevSlide();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        nextSlide();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [movies.length, nextSlide, prevSlide]);

  // Pause auto-play on hover
  const handleMouseEnter = () => setIsAutoPlaying(false);
  const handleMouseLeave = () => setIsAutoPlaying(true);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    const x = e.touches[0].clientX;
    touchStartXRef.current = x;
    touchLastXRef.current = x;
    setIsAutoPlaying(false);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) return;
    touchLastXRef.current = e.touches[0].clientX;
  };

  const handleTouchEnd = () => {
    const startX = touchStartXRef.current;
    const endX = touchLastXRef.current;
    touchStartXRef.current = null;
    touchLastXRef.current = null;
    setIsAutoPlaying(true);
    if (startX === null || endX === null) return;

    const dx = endX - startX;
    if (Math.abs(dx) < 45) return;
    if (dx < 0) nextSlide();
    else prevSlide();
  };

  if (!movies || movies.length === 0) {
    return (
      <div className="relative h-[70vh] bg-gradient-to-br from-cinema-dark to-cinema-black flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-gray-400 mb-4">No trending movies available</h2>
          <p className="text-gray-500">Check back later for the latest releases</p>
        </div>
      </div>
    );
  }

  const currentMovie = movies[currentIndex];

  return (
    <div 
      className="relative h-[70vh] overflow-hidden bg-gradient-to-br from-cinema-dark to-cinema-black"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
    >
      <AnimatePresence mode="wait">
        <motion.div
          key={currentIndex}
          initial={{ opacity: 0, scale: 1.05 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.95 }}
          transition={{ duration: 0.85, ease: [0.25, 0.46, 0.45, 0.94] }}
          className="absolute inset-0"
          style={{ willChange: 'transform, opacity', backfaceVisibility: 'hidden' }}
        >
          {/* Background Image with Ken Burns Effect */}
          <div className="absolute inset-0 overflow-hidden">
            {currentMovie.poster && currentMovie.poster !== '/placeholder.svg' ? (
              <motion.img
                src={currentMovie.poster}
                alt={currentMovie.title}
                className="w-full h-full object-cover"
                initial={{ scale: 1.2, x: -40, y: -20 }}
                animate={{ scale: 1, x: 0, y: 0 }}
                transition={{ duration: 8, ease: [0.25, 0.46, 0.45, 0.94] }}
                style={{ willChange: 'transform' }}
              />
            ) : (
              <motion.div
                className="w-full h-full bg-gradient-to-br from-cinema-blue/20 to-cinema-purple/20 flex items-center justify-center"
                initial={{ scale: 1.15, x: -30, y: -15 }}
                animate={{ scale: 1, x: 0, y: 0 }}
                transition={{ duration: 8, ease: [0.25, 0.46, 0.45, 0.94] }}
                style={{ willChange: 'transform' }}
              >
                <div className="text-center">
                  <div className="w-32 h-32 mx-auto mb-4 bg-cinema-blue/30 rounded-full flex items-center justify-center">
                    <span className="text-cinema-blue text-4xl font-bold">
                      {currentMovie.title.charAt(0).toUpperCase()}
                    </span>
                  </div>
                </div>
              </motion.div>
            )}
            
            {/* Dark overlay for text readability */}
            <motion.div
              className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/50 to-transparent"
              initial={{ opacity: 0.6 }}
              animate={{ opacity: [0.6, 0.75, 0.6] }}
              transition={{ duration: 8, ease: [0.25, 0.46, 0.45, 0.94] }}
              style={{ willChange: 'opacity' }}
            />
            <motion.div
              className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent"
              initial={{ opacity: 0.5 }}
              animate={{ opacity: [0.5, 0.65, 0.5] }}
              transition={{ duration: 8, ease: [0.25, 0.46, 0.45, 0.94] }}
              style={{ willChange: 'opacity' }}
            />
          </div>

          {/* Content with parallax effect */}
          <motion.div
            className="relative h-full flex items-center"
            initial={{ y: 40 }}
            animate={{ y: 0 }}
            transition={{ duration: 1.2, ease: [0.25, 0.46, 0.45, 0.94] }}
            style={{ willChange: 'transform' }}
          >
            <div className="container mx-auto px-4">
              <div className="max-w-2xl">
                <motion.div
                  initial={{ opacity: 0, y: 40, filter: 'blur(8px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                  transition={{ delay: 0.3, duration: 0.85, ease: [0.25, 0.46, 0.45, 0.94] }}
                  style={{ willChange: 'transform, opacity, filter' }}
                >
                  <div className="flex items-center space-x-2 mb-4">
                    <span className="px-3 py-1 bg-cinema-blue/20 text-cinema-blue text-sm font-medium rounded-full border border-cinema-blue/30">
                      Trending #{currentIndex + 1}
                    </span>
                    <span className="px-3 py-1 bg-cinema-purple/20 text-cinema-purple text-sm font-medium rounded-full border border-cinema-purple/30">
                      {currentMovie.category}
                    </span>
                  </div>
                  
                  <h1 className="text-4xl md:text-6xl font-bold text-white mb-4 leading-tight">
                    {currentMovie.title}
                  </h1>
                  
                  <div className="flex items-center space-x-4 mb-6">
                    <div className="flex items-center space-x-1">
                      <span className="text-yellow-400">★</span>
                      <span className="text-white font-medium">{currentMovie.rating.toFixed(1)}</span>
                    </div>
                    <span className="text-gray-300">•</span>
                    <span className="text-gray-300">{currentMovie.year}</span>
                    <span className="text-gray-300">•</span>
                    <span className="text-gray-300">{currentMovie.duration}</span>
                  </div>
                  
                  <p className="text-gray-300 text-lg mb-8 line-clamp-3">
                    {currentMovie.description || "No description available for this movie."}
                  </p>
                  
                  <div className="flex items-center space-x-4">
                    <Link to={`/watch/${currentMovie.id}`}>
                      <Button size="lg" className="bg-cinema-blue hover:bg-cinema-blue/90 text-white px-8 py-3">
                        <Play className="w-5 h-5 mr-2" />
                        Watch Now
                      </Button>
                    </Link>
                    <Link to={`/movie/${currentMovie.id}`}>
                      <Button size="lg" variant="outline" className="border-white/20 text-white hover:bg-white/10 px-8 py-3">
                        <Info className="w-5 h-5 mr-2" />
                        More Info
                      </Button>
                    </Link>
                  </div>
                </motion.div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      </AnimatePresence>

      {/* Navigation Controls */}
      {movies.length > 1 && (
        <>
          {/* Previous/Next Buttons */}
          <button
            onClick={prevSlide}
            className="absolute left-4 top-1/2 -translate-y-1/2 w-12 h-12 bg-black/50 hover:bg-black/70 text-white rounded-full flex items-center justify-center transition-all duration-200 backdrop-blur-sm border border-white/10"
            aria-label="Previous slide"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          
          <button
            onClick={nextSlide}
            className="absolute right-4 top-1/2 -translate-y-1/2 w-12 h-12 bg-black/50 hover:bg-black/70 text-white rounded-full flex items-center justify-center transition-all duration-200 backdrop-blur-sm border border-white/10"
            aria-label="Next slide"
          >
            <ChevronRight className="w-6 h-6" />
          </button>

          {/* Interactive Progress Bar */}
          <div 
            className="absolute inset-x-0 bottom-0 h-1 bg-black/35 cursor-pointer group"
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const x = e.clientX - rect.left;
              const percent = x / rect.width;
              const targetIndex = Math.floor(percent * movies.length);
              setCurrentIndex(targetIndex);
            }}
          >
            {movies.map((_, idx) => (
              <div
                key={idx}
                className="absolute inset-y-0 bg-white/10 transition-all duration-200 group-hover:bg-white/20"
                style={{
                  left: `${(idx / movies.length) * 100}%`,
                  width: `${100 / movies.length}%`,
                }}
              />
            ))}
            <motion.div
              key={`${currentIndex}-${isAutoPlaying ? "play" : "pause"}`}
              className="absolute inset-y-0 bg-gradient-to-r from-cinema-blue to-cinema-purple"
              initial={{ width: "0%" }}
              animate={{ 
                width: isAutoPlaying 
                  ? `${((currentIndex + 1) / movies.length) * 100}%`
                  : `${((currentIndex + 1) / movies.length) * 100}%`
              }}
              transition={{ 
                duration: isAutoPlaying ? AUTOPLAY_MS / 1000 : 0,
                ease: "linear"
              }}
              style={{
                left: `${(currentIndex / movies.length) * 100}%`,
              }}
            />
            {/* Hover preview dots */}
            <div className="absolute -top-2 left-0 right-0 flex justify-between opacity-0 group-hover:opacity-100 transition-opacity duration-200">
              {movies.map((_, idx) => (
                <button
                  key={idx}
                  className="w-2 h-2 bg-white/60 rounded-full hover:bg-white hover:scale-125 transition-all duration-200"
                  style={{ transform: `translateX(${idx === 0 ? 0 : idx === movies.length - 1 ? 0 : 0}px)` }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setCurrentIndex(idx);
                  }}
                />
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default TrendingSlideshow;
