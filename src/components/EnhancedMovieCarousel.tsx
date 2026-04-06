import { useEffect, useRef, useState, useCallback } from "react";
import { motion, useScroll, useTransform, useAnimation, AnimatePresence } from "framer-motion";
import { ChevronLeft, ChevronRight, Shuffle, TrendingUp, Play, Heart, Share2 } from "lucide-react";
import { Button } from "./ui/button";
import EnhancedMovieCard from "./EnhancedMovieCard";
import NativeAd from "./ads/NativeAd";
import { useTouchGestures } from "@/hooks/useTouchGestures";
import { createTouchHandler, getDeviceInfo } from "@/utils/crossPlatformMobile";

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

interface EnhancedMovieCarouselProps {
  title: string;
  movies: Movie[];
  insertAdsEvery?: number;
  showTradingControls?: boolean;
  autoSlide?: boolean;
  slideInterval?: number;
}

const EnhancedMovieCarousel = ({ 
  title, 
  movies, 
  insertAdsEvery, 
  showTradingControls = true,
  autoSlide = true,
  slideInterval = 4000
}: EnhancedMovieCarouselProps) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [isHovering, setIsHovering] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isTrading, setIsTrading] = useState(false);
  const [tradingDirection, setTradingDirection] = useState<'left' | 'right' | null>(null);
  const [isShuffling, setIsShuffling] = useState(false);
  const controls = useAnimation();
  const { scrollXProgress } = useScroll({ container: scrollRef });

  // Touch gestures for mobile swipe navigation
  const { touchProps } = useTouchGestures({
    onSwipeLeft: () => scroll("right", 1),
    onSwipeRight: () => scroll("left", 1),
    swipeThreshold: 30, // Lower threshold for easier swiping on mobile
  });

  // Cross-platform touch handler for better mobile compatibility
  useEffect(() => {
    if (!scrollRef.current) return;
    
    const device = getDeviceInfo();
    const touchHandler = createTouchHandler(scrollRef.current, {
      onSwipe: (direction) => {
        if (direction === 'left') {
          scroll("right", device.isIOS ? 0.8 : 1); // Gentler scroll on iOS
        } else if (direction === 'right') {
          scroll("left", device.isIOS ? 0.8 : 1);
        }
      },
      swipeThreshold: device.isIOS ? 25 : 30, // Lower threshold for iOS
    });

    return () => {
      touchHandler.remove();
    };
  }, []);

  // Enhanced scroll with momentum
  const scroll = useCallback((direction: "left" | "right", momentum = 1) => {
    if (!scrollRef.current) return;
    const viewport = scrollRef.current.clientWidth;
    const cardWidth = 176; // lg:w-44 = 11rem = 176px (largest card width)
    const gap = 16; // space-x-4
    const scrollAmount = Math.floor((cardWidth + gap) * 3 * momentum); // 3 cards at a time
    
    const newScrollLeft = scrollRef.current.scrollLeft + (direction === "left" ? -scrollAmount : scrollAmount);
    scrollRef.current.scrollTo({ 
      left: newScrollLeft, 
      behavior: momentum > 1 ? "smooth" : "auto" 
    });
  }, []);

  // Auto-slide with smooth transitions
  useEffect(() => {
    if (!autoSlide || isHovering || isTrading) return;
    
    const el = scrollRef.current;
    if (!el) return;
    
    let userScrolling = false;
    let lastPos = el.scrollLeft;
    
    const onScroll = () => {
      userScrolling = true;
      lastPos = el.scrollLeft;
      clearTimeout(scrollTimeout);
      scrollTimeout = window.setTimeout(() => { userScrolling = false; }, 1500);
    };
    
    el.addEventListener("scroll", onScroll, { passive: true });
    let scrollTimeout = 0 as unknown as number;
    
    const interval = window.setInterval(() => {
      if (isHovering || userScrolling || isTrading) return;
      
      const nearEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 100;
      if (nearEnd) {
        // Smooth loop back to start
        el.scrollTo({ left: 0, behavior: "smooth" });
        setCurrentIndex(0);
      } else {
        scroll("right", 1.2);
        setCurrentIndex(prev => (prev + 1) % movies.length);
      }
    }, slideInterval);

    return () => {
      el.removeEventListener("scroll", onScroll as any);
      clearInterval(interval);
      clearTimeout(scrollTimeout);
    };
  }, [autoSlide, isHovering, isTrading, movies.length, scroll, slideInterval]);

  // Trading animation
  const tradeMovies = useCallback(async (direction: 'left' | 'right') => {
    if (isTrading || movies.length < 2) return;
    
    setIsTrading(true);
    setTradingDirection(direction);
    
    // Animate the trading motion
    await controls.start({
      x: direction === 'left' ? -100 : 100,
      opacity: 0.3,
      scale: 0.8,
      transition: { duration: 0.3, ease: "easeInOut" }
    });
    
    // Simulate trading (swap movies in array)
    await new Promise(resolve => setTimeout(resolve, 300));
    
    await controls.start({
      x: 0,
      opacity: 1,
      scale: 1,
      transition: { duration: 0.3, ease: "easeOut" }
    });
    
    // Shuffle the movies array
    if (direction === 'left') {
      const first = movies[0];
      movies.shift();
      movies.push(first);
    } else {
      const last = movies[movies.length - 1];
      movies.pop();
      movies.unshift(last);
    }
    
    setTimeout(() => {
      setIsTrading(false);
      setTradingDirection(null);
    }, 300);
  }, [isTrading, movies, controls]);

  // Shuffle all movies
  const shuffleMovies = useCallback(async () => {
    if (isShuffling) return;
    
    setIsShuffling(true);
    
    await controls.start({
      rotateY: 360,
      scale: 0.8,
      opacity: 0.5,
      transition: { duration: 0.5, ease: "easeInOut" }
    });
    
    // Fisher-Yates shuffle
    const shuffled = [...movies];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    
    await controls.start({
      rotateY: 0,
      scale: 1,
      opacity: 1,
      transition: { duration: 0.5, ease: "easeOut" }
    });
    
    setTimeout(() => {
      setIsShuffling(false);
    }, 500);
  }, [isShuffling, movies, controls]);

  // Prepare items with ads
  const items: Array<{ type: 'movie'; data: Movie } | { type: 'ad'; key: string }> = [];
  for (let i = 0; i < movies.length; i++) {
    items.push({ type: 'movie', data: movies[i] });
    if (insertAdsEvery && insertAdsEvery > 0 && (i + 1) % insertAdsEvery === 0 && i !== movies.length - 1) {
      items.push({ type: 'ad', key: `ad-${i}` });
    }
  }

  return (
    <div className="mb-12 relative">
      {/* Enhanced Header with Trading Controls */}
      <div className="flex items-center justify-between mb-6 px-4">
        <div className="flex items-center space-x-3">
          <motion.h2 
            className="text-2xl md:text-3xl font-bold text-white bg-gradient-to-r from-cinema-blue to-cinema-purple bg-clip-text text-transparent"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5 }}
          >
            {title}
          </motion.h2>
          {movies.some(m => m.trending) && (
            <motion.div
              initial={{ opacity: 0, scale: 0 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.3 }}
              className="flex items-center space-x-1 px-2 py-1 bg-gradient-to-r from-orange-500 to-red-500 rounded-full"
            >
              <TrendingUp className="h-3 w-3 text-white" />
              <span className="text-xs text-white font-semibold">Trending</span>
            </motion.div>
          )}
        </div>
        
        {showTradingControls && (
          <motion.div 
            className="flex items-center space-x-2"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5 }}
          >
            {/* Trading Controls */}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => tradeMovies('left')}
              disabled={isTrading || movies.length < 2}
              className="hover:bg-cinema-blue/20 text-cinema-blue border border-cinema-blue/30"
            >
              <Shuffle className="h-4 w-4 mr-1" />
              Trade Left
            </Button>
            
            <Button
              variant="ghost"
              size="sm"
              onClick={shuffleMovies}
              disabled={isShuffling}
              className="hover:bg-purple-500/20 text-purple-400 border border-purple-400/30"
            >
              <Shuffle className="h-4 w-4 mr-1" />
              Shuffle
            </Button>
            
            <Button
              variant="ghost"
              size="sm"
              onClick={() => tradeMovies('right')}
              disabled={isTrading || movies.length < 2}
              className="hover:bg-cinema-blue/20 text-cinema-blue border border-cinema-blue/30"
            >
              Trade Right
              <Shuffle className="h-4 w-4 ml-1" />
            </Button>
            
            {/* Navigation Controls */}
            <div className="w-px h-6 bg-border mx-2" />
            
            <Button
              variant="ghost"
              size="icon"
              onClick={() => scroll("left", 1.5)}
              className="hover:bg-white/10 backdrop-blur-sm"
              aria-label="Scroll left"
            >
              <ChevronLeft className="h-6 w-6" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => scroll("right", 1.5)}
              className="hover:bg-white/10 backdrop-blur-sm"
              aria-label="Scroll right"
            >
              <ChevronRight className="h-6 w-6" />
            </Button>
          </motion.div>
        )}
      </div>

      {/* Progress Indicator */}
      <div className="relative mb-4 px-4">
        <div className="h-1 bg-white/10 rounded-full overflow-hidden">
          <motion.div
            className="h-full bg-gradient-to-r from-cinema-blue to-cinema-purple"
            style={{ scaleX: scrollXProgress }}
            initial={{ scaleX: 0 }}
          />
        </div>
      </div>

      {/* Enhanced Carousel Container */}
      <motion.div
        animate={controls}
        className="relative"
      >
        <div
          ref={scrollRef}
          {...touchProps}
          className={`flex space-x-3 sm:space-x-4 overflow-x-auto px-3 sm:px-4 pb-4 snap-x snap-mandatory hide-scrollbar ${
            isTrading ? 'pointer-events-none' : ''
          }`}
          style={{ 
            scrollbarWidth: "none", 
            WebkitOverflowScrolling: "touch" as any,
            scrollBehavior: isTrading ? 'auto' : 'smooth',
            touchAction: 'pan-y pinch-zoom'
          }}
          onMouseEnter={() => setIsHovering(true)}
          onMouseLeave={() => setIsHovering(false)}
        >
          <AnimatePresence mode="popLayout">
            {items.map((item, idx) => {
              const amplitude = (idx % 2 === 0 ? 8 : -8);
              
              return item.type === 'movie' ? (
                <motion.div
                  key={`${item.data.id}-${idx}`}
                  className="flex-shrink-0 w-28 xs:w-32 sm:w-36 md:w-40 lg:w-44 snap-start"
                  initial={{ opacity: 0, scale: 0.8, y: 20 }}
                  animate={{ 
                    opacity: isTrading ? 0.3 : 1, 
                    scale: isTrading ? 0.8 : 1,
                    y: 0
                  }}
                  whileHover={{ 
                    scale: 1.05, 
                    y: -10,
                    transition: { duration: 0.2 }
                  }}
                  whileTap={{ scale: 0.98 }}
                  viewport={{ once: true }}
                  transition={{ 
                    duration: 0.4, 
                    delay: idx * 0.1,
                    ease: "easeOut"
                  }}
                >
                  <div className="relative group">
                    <EnhancedMovieCard {...item.data} />
                    
                    {/* Quick Action Buttons */}
                    <motion.div
                      className="absolute top-2 right-2 flex flex-col space-y-2 opacity-0 group-hover:opacity-100 transition-opacity"
                      initial={{ opacity: 0 }}
                      whileHover={{ opacity: 1 }}
                    >
                      <Button
                        size="icon"
                        variant="secondary"
                        className="h-8 w-8 rounded-full bg-black/60 backdrop-blur-sm hover:bg-cinema-blue"
                      >
                        <Heart className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="secondary"
                        className="h-8 w-8 rounded-full bg-black/60 backdrop-blur-sm hover:bg-cinema-blue"
                      >
                        <Share2 className="h-4 w-4" />
                      </Button>
                    </motion.div>
                    
                    {/* Trading Indicator */}
                    {isTrading && (
                      <motion.div
                        className="absolute inset-0 border-2 border-cinema-blue rounded-lg"
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ 
                          opacity: [0, 1, 0], 
                          scale: [0.8, 1.1, 0.8] 
                        }}
                        transition={{ 
                          duration: 0.6, 
                          repeat: Infinity 
                        }}
                      />
                    )}
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key={item.key}
                  className="flex-shrink-0 w-28 xs:w-32 sm:w-36 md:w-40 lg:w-44 snap-start"
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  whileTap={{ scale: 0.98 }}
                  transition={{ duration: 0.3 }}
                >
                  <NativeAd index={idx} />
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      </motion.div>

      {/* Trading Animation Overlay */}
      <AnimatePresence>
        {isTrading && (
          <motion.div
            className="absolute inset-0 pointer-events-none flex items-center justify-center"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="text-cinema-blue text-2xl font-bold"
              initial={{ scale: 0, rotate: -180 }}
              animate={{ scale: 1, rotate: 0 }}
              exit={{ scale: 0, rotate: 180 }}
              transition={{ duration: 0.5 }}
            >
              <Shuffle className="h-8 w-8" />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default EnhancedMovieCarousel;
