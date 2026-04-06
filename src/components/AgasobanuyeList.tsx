import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Button } from "./ui/button";
import { Play, Heart, Upload, Grid, List } from "lucide-react";
import { Link } from "react-router-dom";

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

interface AgasobanuyeListProps {
  movies: Movie[];
}

const AgasobanuyeList = ({ movies }: AgasobanuyeListProps) => {
  // Check if movie has custom thumbnail (uploaded)
  const isUploadedMovie = (movieId: string): boolean => {
    try {
      const customThumbnails = JSON.parse(localStorage.getItem("customThumbnails") || "{}");
      return !!customThumbnails[movieId];
    } catch {
      return false;
    }
  };

  // Check if movie is in saved list
  const isSavedMovie = (movieId: string): boolean => {
    try {
      const raw = localStorage.getItem("myList");
      if (!raw) return false;
      const arr = JSON.parse(raw) as { id: string }[];
      const savedIds = new Set<string>((Array.isArray(arr) ? arr : []).map((x) => String(x.id)));
      return savedIds.has(movieId);
    } catch {
      return false;
    }
  };

  // Group movies by first letter and sort alphabetically
  const moviesByLetter = () => {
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
  };

  if (movies.length === 0) {
    return (
      <div className="text-center py-12">
        <Heart className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
        <p className="text-muted-foreground">Your collection is empty</p>
        <p className="text-sm text-muted-foreground mt-2">Add movies to see them here</p>
      </div>
    );
  }

  const groupedMovies = moviesByLetter();

  return (
    <div className="space-y-8">
      {Object.keys(groupedMovies).map((letter) => (
        <div key={letter} className="space-y-4">
          {/* Letter Header Card */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-gradient-to-r from-cinema-blue to-cinema-purple text-white rounded-lg p-4 shadow-lg"
          >
            <h3 className="text-xl font-bold">
              {letter} ({groupedMovies[letter].length})
            </h3>
            <p className="text-sm opacity-90">
              {groupedMovies[letter].length} movie{groupedMovies[letter].length !== 1 ? 's' : ''}
            </p>
          </motion.div>
          
          {/* Movie Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {groupedMovies[letter].map((movie, index) => (
              <motion.div
                key={movie.id}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: index * 0.05 }}
                className="group bg-card rounded-lg shadow-md hover:shadow-xl transition-all duration-300 overflow-hidden border border-border"
              >
                {/* Movie Poster */}
                <div className="relative aspect-[2/3] overflow-hidden">
                  <img
                    src={movie.poster}
                    alt={movie.title}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  
                  {/* Status Indicators */}
                  <div className="absolute top-2 left-2 flex gap-1">
                    {isUploadedMovie(movie.id) && (
                      <div className="bg-green-500 text-white rounded-full p-1 shadow-lg" title="Uploaded">
                        <Upload className="w-3 h-3" />
                      </div>
                    )}
                    {isSavedMovie(movie.id) && (
                      <div className="bg-red-500 text-white rounded-full p-1 shadow-lg" title="Saved">
                        <Heart className="w-3 h-3" />
                      </div>
                    )}
                  </div>
                  
                  {/* Play Button Overlay */}
                  <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center">
                    <Link to={`/movie/${movie.id}`}>
                      <Button
                        size="sm"
                        className="bg-white/90 hover:bg-white text-black shadow-lg"
                      >
                        <Play className="w-4 h-4 mr-1" />
                        Play
                      </Button>
                    </Link>
                  </div>
                </div>
                
                {/* Movie Info Card */}
                <div className="p-4">
                  <h4 className="font-semibold text-sm mb-1 line-clamp-1 group-hover:text-primary transition-colors">
                    {movie.title}
                  </h4>
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>{movie.year}</span>
                    {movie.rating && (
                      <span className="flex items-center gap-1">
                        <span className="text-yellow-500">★</span>
                        {movie.rating}
                      </span>
                    )}
                  </div>
                  {movie.category && (
                    <p className="text-xs text-muted-foreground mt-1">{movie.category}</p>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};

export default AgasobanuyeList;
