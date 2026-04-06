import { useEffect, useRef, useState, useCallback } from "react";
import { motion, useMotionValue, useSpring, useAnimation, AnimatePresence, useReducedMotion } from "framer-motion";
import { Play, Plus, Info, Star, Check, Heart, Share2, TrendingUp, Eye } from "lucide-react";
import { Button } from "./ui/button";
import { Link } from "react-router-dom";
import { Badge } from "./ui/badge";

const MotionStar = motion(Star);

interface EnhancedMovieCardProps {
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
  isInList?: boolean;
  onToggleList?: (movieId: string) => void;
  onShare?: (movie: any) => void;
  enableTrading?: boolean;
  tradingAnimation?: 'slide' | 'flip' | 'fade';
}

const EnhancedMovieCard = ({ 
  id, 
  title, 
  poster, 
  rating, 
  year, 
  duration, 
  category, 
  trailer,
  views = 0,
  trending = false,
  isInList = false,
  onToggleList,
  onShare,
  enableTrading = true,
  tradingAnimation = 'slide'
}: EnhancedMovieCardProps) => {
  // Enhanced interaction states
  const reduceMotion = useReducedMotion();
  const [isHovered, setIsHovered] = useState(false);
  const [isLiked, setIsLiked] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [canPreview] = useState(() => {
    if (typeof window === "undefined") return false;
    const mq = window.matchMedia ? window.matchMedia("(hover: hover) and (pointer: fine)") : null;
    return !!mq?.matches;
  });

  // 3D tilt effect
  const cardRef = useRef<HTMLDivElement>(null);
  const mvX = useMotionValue(0);
  const mvY = useMotionValue(0);
  const rotateX = useSpring(mvY, { stiffness: 300, damping: 30 });
  const rotateY = useSpring(mvX, { stiffness: 300, damping: 30 });
  const [glare, setGlare] = useState({ x: 50, y: 50 });

  // Preview video
  const trailerRef = useRef<HTMLVideoElement | null>(null);
  const startTimerRef = useRef<number | null>(null);
  const stopTimerRef = useRef<number | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const controls = useAnimation();

  // Enhanced mouse move for 3D effect
  const onMouseMove = useCallback((e: React.MouseEvent) => {
    if (!cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const max = 15; // Increased tilt for more dramatic effect
    mvY.set((0.5 - py) * max);
    mvX.set((px - 0.5) * max);
    setGlare({ x: Math.round(px * 100), y: Math.round(py * 100) });
  }, [mvX, mvY]);

  const onMouseLeave = useCallback(() => {
    mvX.set(0);
    mvY.set(0);
    setGlare({ x: 50, y: 50 });
  }, [mvX, mvY]);

  // Enhanced trailer preview
  useEffect(() => {
    if (!canPreview || !trailer || !isHovered) {
      if (previewing && trailerRef.current) {
        trailerRef.current.pause();
        trailerRef.current.currentTime = 0;
      }
      setPreviewing(false);
      return;
    }

    startTimerRef.current = window.setTimeout(() => {
      setPreviewing(true);
    }, 800);

    stopTimerRef.current = window.setTimeout(() => {
      if (trailerRef.current) {
        trailerRef.current.pause();
        trailerRef.current.currentTime = 0;
      }
      setPreviewing(false);
    }, 5000);

    return () => {
      if (startTimerRef.current) clearTimeout(startTimerRef.current);
      if (stopTimerRef.current) clearTimeout(stopTimerRef.current);
    };
  }, [canPreview, trailer, isHovered, previewing]);

  useEffect(() => {
    if (previewing && trailerRef.current) {
      trailerRef.current.play().catch((err: any) => {
        if (err?.name === "AbortError") return;
      });
    }
  }, [previewing]);

  // Trading animations
  const performTradeAnimation = useCallback(async () => {
    if (!enableTrading) return;

    switch (tradingAnimation) {
      case 'slide':
        await controls.start({
          x: [0, -20, 20, 0],
          transition: { duration: 0.6, ease: "easeInOut" }
        });
        break;
      case 'flip':
        await controls.start({
          rotateY: 360,
          transition: { duration: 0.8, ease: "easeInOut" }
        });
        break;
      case 'fade':
        await controls.start({
          opacity: [1, 0.3, 1],
          scale: [1, 0.9, 1],
          transition: { duration: 0.5, ease: "easeInOut" }
        });
        break;
    }
  }, [controls, enableTrading, tradingAnimation]);

  const handleLike = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    setIsLiked(!isLiked);
  }, [isLiked]);

  const handleShare = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    onShare?.({ id, title, poster });
  }, [id, title, poster, onShare]);

  const handleToggleList = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    onToggleList?.(id);
  }, [id, onToggleList]);

  const formatViews = (viewCount: number) => {
    if (viewCount >= 1000000) return `${(viewCount / 1000000).toFixed(1)}M`;
    if (viewCount >= 1000) return `${(viewCount / 1000).toFixed(1)}K`;
    return viewCount.toString();
  };

  return (
    <motion.div
      ref={cardRef}
      className="relative group cursor-pointer"
      animate={controls}
      onMouseMove={onMouseMove}
      onMouseLeave={onMouseLeave}
      onMouseEnter={() => setIsHovered(true)}
      onMouseDown={() => performTradeAnimation()}
      style={{
        rotateX: reduceMotion ? 0 : rotateX,
        rotateY: reduceMotion ? 0 : rotateY,
        transformStyle: "preserve-3d",
        perspective: "1000px"
      }}
      whileHover={reduceMotion ? undefined : {
        scale: 1.05,
        transition: { duration: 0.2, ease: "easeOut" }
      }}
      whileTap={reduceMotion ? undefined : { scale: 0.99 }}
    >
      {/* Card Container */}
      <div className="relative w-full h-full overflow-hidden rounded-xl bg-gradient-to-br from-gray-950 via-gray-900 to-gray-800 shadow-2xl ring-1 ring-white/10 group-hover:ring-cinema-blue/25">
        
        {/* Movie Poster/Video */}
        <div className="relative aspect-[2/3] overflow-hidden">
          {trailer && previewing ? (
            <video
              ref={trailerRef}
              src={trailer}
              className="absolute inset-0 w-full h-full object-cover"
              muted
              playsInline
              loop
              style={{ filter: "brightness(0.9)" }}
            />
          ) : (
            <motion.img
              src={poster}
              alt={title}
              className="w-full h-full object-cover"
              loading="lazy"
              onLoad={() => setImgLoaded(true)}
              animate={{
                opacity: imgLoaded ? 1 : 0,
                scale: !reduceMotion && isHovered ? 1.1 : 1,
              }}
              transition={{ duration: 0.45, ease: "easeOut" }}
            />
          )}
          
          {/* Glare Effect */}
          <motion.div
            className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-200"
            style={{
              background: `radial-gradient(circle at ${glare.x}% ${glare.y}%, rgba(255,255,255,0.3) 0%, transparent 50%)`
            }}
          />
          
          {/* Gradient Overlay */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
          
          {/* Trending Badge */}
          {trending && (
            <motion.div
              className="absolute top-2 left-2"
              initial={{ opacity: 0, scale: 0 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.2 }}
            >
              <Badge className="bg-gradient-to-r from-orange-500 to-red-500 text-white border-none">
                <TrendingUp className="h-3 w-3 mr-1" />
                Trending
              </Badge>
            </motion.div>
          )}
          
          {/* Views Counter */}
          {views > 0 && (
            <motion.div
              className="absolute top-2 right-2"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.3 }}
            >
              <Badge variant="secondary" className="bg-black/60 backdrop-blur-sm text-white">
                <Eye className="h-3 w-3 mr-1" />
                {formatViews(views)}
              </Badge>
            </motion.div>
          )}
          
          {/* Hover Actions */}
          <AnimatePresence>
            {isHovered && (
              <motion.div
                className="absolute inset-0 flex items-center justify-center"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <div className="flex flex-col items-center space-y-2">
                  <Button
                    size="icon"
                    className="w-12 h-12 rounded-full bg-cinema-blue hover:bg-cinema-blue-glow shadow-lg"
                    onClick={handleLike}
                  >
                    <Heart className={`h-5 w-5 ${isLiked ? 'fill-white' : ''}`} />
                  </Button>
                  <div className="flex space-x-2">
                    <Button
                      size="icon"
                      variant="secondary"
                      className="w-10 h-10 rounded-full bg-black/60 backdrop-blur-sm hover:bg-cinema-blue"
                      onClick={handleShare}
                    >
                      <Share2 className="h-4 w-4" />
                    </Button>
                    <Button
                      size="icon"
                      variant="secondary"
                      className="w-10 h-10 rounded-full bg-black/60 backdrop-blur-sm hover:bg-cinema-blue"
                      onClick={handleToggleList}
                    >
                      {isInList ? (
                        <Check className="h-4 w-4" />
                      ) : (
                        <Plus className="h-4 w-4" />
                      )}
                    </Button>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
        
        {/* Movie Info */}
        <div className="absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-black/90 to-transparent">
          <h3 className="text-white font-semibold text-sm line-clamp-1 mb-1 group-hover:text-cinema-blue transition-colors">
            {title}
          </h3>
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-2 text-xs text-gray-300">
              <span>{year}</span>
              {category && <span>• {category}</span>}
            </div>
            <div className="flex items-center space-x-1">
              <MotionStar
                className="h-3 w-3 text-yellow-400 fill-yellow-400"
                animate={
                  reduceMotion
                    ? undefined
                    : isHovered
                      ? { rotate: [0, 10, -8, 0], scale: [1, 1.12, 1] }
                      : { rotate: 0, scale: 1 }
                }
                transition={{ duration: 0.55, ease: "easeOut" }}
              />
              <span className="text-xs text-white font-medium">{rating}</span>
            </div>
          </div>
          {duration && (
            <div className="text-xs text-gray-400 mt-1">{duration}</div>
          )}
        </div>
        
        {/* Quick Play Button */}
        <AnimatePresence>
          {isHovered && (
            <motion.div
              className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2"
              initial={{ opacity: 0, scale: 0 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0 }}
              transition={{ delay: 0.1 }}
            >
              <Link to={`/watch/${id}`}>
                <Button
                  size="icon"
                  className="w-14 h-14 rounded-full bg-cinema-blue hover:bg-cinema-blue-glow shadow-xl"
                >
                  <Play className="h-6 w-6 ml-1" />
                </Button>
              </Link>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
};

export default EnhancedMovieCard;
