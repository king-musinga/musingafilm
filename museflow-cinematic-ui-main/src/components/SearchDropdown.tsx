import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { Search, X, Film, Clock, Star, Calendar } from "lucide-react";
import apiService from "@/services/api";
import { Movie } from "@/services/api";
import { Link } from "react-router-dom";

interface SearchDropdownProps {
  isOpen: boolean;
  onClose: () => void;
  query: string;
  onQueryChange: (query: string) => void;
}

const SearchDropdown = ({ isOpen, onClose, query, onQueryChange }: SearchDropdownProps) => {
  const [selectedIndex, setSelectedIndex] = useState(0);

  const { data: searchResults = [], isLoading } = useQuery({
    queryKey: ["search", query],
    queryFn: () => apiService.searchMovies(query),
    enabled: query.length >= 2,
    staleTime: 300000, // 5 minutes
  });

  // Reset selected index when results change
  useEffect(() => {
    setSelectedIndex(0);
  }, [searchResults]);

  // Handle keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen || searchResults.length === 0) return;

      switch (e.key) {
        case "ArrowDown":
          e.preventDefault();
          setSelectedIndex((prev) => (prev + 1) % searchResults.length);
          break;
        case "ArrowUp":
          e.preventDefault();
          setSelectedIndex((prev) => (prev - 1 + searchResults.length) % searchResults.length);
          break;
        case "Enter":
          e.preventDefault();
          if (searchResults[selectedIndex]) {
            window.location.href = `/movie/${searchResults[selectedIndex].id}`;
          }
          break;
        case "Escape":
          onClose();
          break;
      }
    };

    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, searchResults, selectedIndex, onClose]);

  const transformMovie = (movie: Movie) => ({
    id: movie.id.toString(),
    title: movie.title,
    poster: apiService.getThumbnailUrl(movie),
    rating: Number(movie.rating) || 0,
    year: movie.year?.toString() || "",
    duration: "2h",
    category: movie.category || "Unknown",
  });

  const transformedResults = searchResults.map(transformMovie);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div 
          className="fixed inset-0 z-50" 
          onClick={onClose}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
        >
          <motion.div
            className="absolute top-16 left-1/2 -translate-x-1/2 w-full max-w-2xl bg-cinema-dark/95 backdrop-blur-xl border border-cinema-blue/20 rounded-xl shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, scale: 0.95, y: -20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -20 }}
            transition={{ 
              duration: 0.3, 
              ease: [0.25, 0.46, 0.45, 0.94],
              staggerChildren: 0.05
            }}
          >
          {/* Search Input */}
          <div className="p-4 border-b border-cinema-blue/20">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-cinema-blue" />
              <input
                type="text"
                value={query}
                onChange={(e) => onQueryChange(e.target.value)}
                placeholder="Search movies, actors, genres..."
                className="w-full bg-cinema-darker/50 border border-cinema-blue/30 rounded-lg pl-10 pr-10 py-3 text-white placeholder-gray-400 focus:outline-none focus:border-cinema-blue focus:ring-2 focus:ring-cinema-blue/20"
                autoFocus
              />
              <button
                onClick={onClose}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Search Results */}
          <motion.div 
            className="max-h-96 overflow-y-auto"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.1, duration: 0.3 }}
          >
            {isLoading && query.length >= 2 ? (
              <motion.div 
                className="flex items-center justify-center py-12"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.3 }}
              >
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-cinema-blue"></div>
              </motion.div>
            ) : query.length < 2 ? (
              <motion.div 
                className="text-center py-12"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1, duration: 0.3 }}
              >
                <Search className="w-12 h-12 text-gray-600 mx-auto mb-4" />
                <p className="text-gray-400">Type at least 2 characters to search</p>
              </motion.div>
            ) : transformedResults.length > 0 ? (
              <motion.div 
                className="py-2"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.15, duration: 0.3 }}
              >
                <motion.div 
                  className="px-4 py-2 text-xs text-gray-500 font-medium uppercase tracking-wider"
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.2, duration: 0.3 }}
                >
                  Search Results ({transformedResults.length})
                </motion.div>
                {transformedResults.map((movie, index) => (
                  <motion.div
                    key={movie.id}
                    initial={{ opacity: 0, x: -20, scale: 0.95 }}
                    animate={{ opacity: 1, x: 0, scale: 1 }}
                    transition={{ 
                      delay: 0.25 + index * 0.06, 
                      duration: 0.4, 
                      ease: [0.25, 0.46, 0.45, 0.94] 
                    }}
                    whileHover={{ scale: 1.02, x: 4 }}
                    style={{ originX: 0 }}
                  >
                    <Link
                      to={`/movie/${movie.id}`}
                      onClick={onClose}
                      className={`block px-4 py-3 hover:bg-cinema-blue/10 transition-colors ${
                        index === selectedIndex ? "bg-cinema-blue/20" : ""
                      }`}
                    >
                    <div className="flex items-center space-x-4">
                      <div className="flex-shrink-0 w-12 h-16 rounded-lg overflow-hidden bg-cinema-darker">
                        {movie.poster && movie.poster !== '/placeholder.svg' ? (
                          <img
                            src={movie.poster}
                            alt={movie.title}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-cinema-blue/20 to-cinema-purple/20 flex items-center justify-center">
                            <Film className="w-6 h-6 text-cinema-blue" />
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="text-white font-medium line-clamp-1 mb-1">
                          {movie.title}
                        </h3>
                        <div className="flex items-center space-x-3 text-sm text-gray-400">
                          <div className="flex items-center space-x-1">
                            <Star className="w-3 h-3 text-yellow-400" />
                            <span>{movie.rating.toFixed(1)}</span>
                          </div>
                          <span>•</span>
                          <span>{movie.year}</span>
                          <span>•</span>
                          <span className="text-cinema-blue">{movie.category}</span>
                        </div>
                      </div>
                      <div className="flex-shrink-0 text-gray-400">
                        <Calendar className="w-4 h-4" />
                      </div>
                    </div>
                    </Link>
                  </motion.div>
                ))}
              </motion.div>
            ) : (
              <motion.div 
                className="text-center py-12"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.2, duration: 0.3 }}
              >
                <Film className="w-12 h-12 text-gray-600 mx-auto mb-4" />
                <h3 className="text-white font-medium mb-2">No results found</h3>
                <p className="text-gray-400 text-sm">
                  Try searching with different keywords or check the spelling
                </p>
              </motion.div>
            )}
          </motion.div>

          {/* Search Tips */}
          {query.length >= 2 && transformedResults.length === 0 && !isLoading && (
            <motion.div 
              className="border-t border-cinema-blue/20 p-4 bg-cinema-darker/30"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3, duration: 0.3 }}
            >
              <div className="text-xs text-gray-400 space-y-1">
                <p className="font-medium text-gray-300">Search Tips:</p>
                <ul className="space-y-1 ml-4">
                  <li>• Try movie titles, genres, or categories</li>
                  <li>• Use partial words (e.g., "act" for "Action")</li>
                  <li>• Check spelling for better results</li>
                </ul>
              </div>
            </motion.div>
          )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default SearchDropdown;
