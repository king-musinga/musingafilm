import { useState } from "react";
import { motion } from "framer-motion";
import { Play, Plus, Info, Star } from "lucide-react";
import { Button } from "./ui/button";
import { Link } from "react-router-dom";

interface MovieCardProps {
  id: string;
  title: string;
  poster: string;
  rating: number;
  year: string;
  duration?: string;
  category?: string;
}

const MovieCard = ({ id, title, poster, rating, year, duration, category }: MovieCardProps) => {
  const [isHovered, setIsHovered] = useState(false);
  const [imageError, setImageError] = useState(false);

  return (
    <motion.div
      className="group relative overflow-hidden rounded-lg cursor-pointer"
      onHoverStart={() => setIsHovered(true)}
      onHoverEnd={() => setIsHovered(false)}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      {/* Movie Poster */}
      <div className="relative aspect-[2/3] overflow-hidden">
        {!imageError ? (
          <motion.img
            src={poster}
            alt={title}
            className="w-full h-full object-cover"
            animate={{ scale: isHovered ? 1.1 : 1 }}
            transition={{ duration: 0.3 }}
            onError={() => setImageError(true)}
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-cinema-dark to-cinema-black flex items-center justify-center">
            <div className="text-center p-4">
              <div className="w-16 h-16 mx-auto mb-2 bg-cinema-blue/20 rounded-full flex items-center justify-center">
                <span className="text-cinema-blue text-2xl font-bold">
                  {title.charAt(0).toUpperCase()}
                </span>
              </div>
              <p className="text-gray-400 text-sm line-clamp-2">{title}</p>
            </div>
          </div>
        )}
        
        {/* Gradient Overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black via-black/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300" />

        {/* Hover Actions */}
        <motion.div
          className="absolute inset-0 flex flex-col justify-end p-4"
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: isHovered ? 1 : 0, y: isHovered ? 0 : 20 }}
          transition={{ duration: 0.3 }}
        >
          <h3 className="text-white font-bold text-lg mb-2 line-clamp-2">{title}</h3>
          
          <div className="flex items-center space-x-2 text-sm text-gray-300 mb-3">
            <div className="flex items-center space-x-1">
              <Star className="h-4 w-4 text-yellow-500 fill-yellow-500" />
              <span>{Number(rating).toFixed(1)}</span>
            </div>
            <span>•</span>
            <span>{year}</span>
            {duration && (
              <>
                <span>•</span>
                <span>{duration}</span>
              </>
            )}
          </div>

          {category && (
            <span className="inline-block px-2 py-1 text-xs bg-cinema-blue/20 text-cinema-blue rounded mb-3 w-fit">
              {category}
            </span>
          )}

          <div className="flex space-x-2">
            <Link to={`/watch/${id}`} className="flex-1">
              <Button size="sm" className="w-full bg-cinema-blue hover:bg-cinema-blue-glow">
                <Play className="h-4 w-4 mr-1" />
                Play
              </Button>
            </Link>
            <Button size="sm" variant="outline" className="border-white/20 hover:border-cinema-blue">
              <Plus className="h-4 w-4" />
            </Button>
            <Link to={`/movie/${id}`}>
              <Button size="sm" variant="outline" className="border-white/20 hover:border-cinema-blue">
                <Info className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        </motion.div>
      </div>
    </motion.div>
  );
};

export default MovieCard;
