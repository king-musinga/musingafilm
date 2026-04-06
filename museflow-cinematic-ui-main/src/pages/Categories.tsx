import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import apiService from "@/services/api";
import Header from "@/components/Header";
import MovieCarousel from "@/components/MovieCarousel";
import { Movie } from "@/services/api";
import { Film, Grid3x3, List } from "lucide-react";

const Categories = () => {
  const { data: categories = [], isLoading: categoriesLoading } = useQuery({
    queryKey: ["categories"],
    queryFn: () => apiService.getCategories(),
  });

  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  const { data: categoryMovies = [], isLoading: moviesLoading } = useQuery({
    queryKey: ["movies", "category", selectedCategory],
    queryFn: () => selectedCategory ? apiService.getMoviesByCategory(selectedCategory) : [],
    enabled: !!selectedCategory,
  });

  // Transform movie data to match expected format
  const transformMovie = (movie: Movie) => ({
    id: movie.id.toString(),
    title: movie.title,
    poster: apiService.getThumbnailUrl(movie),
    rating: Number(movie.rating) || 0,
    year: movie.year?.toString() || "",
    duration: "2h", // Default duration since API doesn't provide it
    category: movie.category || "Unknown",
  });

  const transformedMovies = categoryMovies.map(transformMovie);

  // Get category statistics
  const categoryStats = categories.reduce((acc, category) => {
    acc[category] = (acc[category] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  if (categoriesLoading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <div className="container mx-auto px-4 py-8">
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-cinema-blue"></div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl md:text-4xl font-bold text-white mb-4">
            Movie Categories
          </h1>
          <p className="text-gray-400 text-lg">
            Browse movies by their genres and categories
          </p>
        </div>

        {/* Categories Grid */}
        {!selectedCategory && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 mb-8">
            {categories.map((category) => (
              <div
                key={category}
                onClick={() => setSelectedCategory(category)}
                className="bg-gradient-to-br from-cinema-dark to-cinema-darker rounded-lg p-6 border border-cinema-blue/20 hover:border-cinema-blue/40 transition-all duration-300 cursor-pointer group hover:transform hover:scale-105"
              >
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 bg-cinema-blue/20 rounded-full flex items-center justify-center group-hover:bg-cinema-blue/30 transition-colors">
                    <Film className="w-6 h-6 text-cinema-blue" />
                  </div>
                  <span className="text-cinema-blue font-semibold">
                    {categoryStats[category] || 0} movies
                  </span>
                </div>
                <h3 className="text-xl font-bold text-white mb-2">
                  {category}
                </h3>
                <p className="text-gray-400 text-sm">
                  Browse all {category.toLowerCase()} movies
                </p>
              </div>
            ))}
          </div>
        )}

        {/* Selected Category View */}
        {selectedCategory && (
          <div className="space-y-6">
            {/* Back Button and Category Header */}
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center space-x-4">
                <button
                  onClick={() => setSelectedCategory(null)}
                  className="text-cinema-blue hover:text-cinema-blue/80 transition-colors flex items-center space-x-2"
                >
                  <span>← Back to Categories</span>
                </button>
                <div className="h-6 w-px bg-gray-600"></div>
                <h2 className="text-2xl font-bold text-white">
                  {selectedCategory}
                </h2>
                <span className="text-gray-400">
                  ({transformedMovies.length} movies)
                </span>
              </div>
              
              {/* View Mode Toggle */}
              <div className="flex items-center space-x-2 bg-cinema-dark rounded-lg p-1">
                <button
                  onClick={() => setViewMode("grid")}
                  className={`p-2 rounded ${viewMode === "grid" ? "bg-cinema-blue text-white" : "text-gray-400 hover:text-white"}`}
                >
                  <Grid3x3 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setViewMode("list")}
                  className={`p-2 rounded ${viewMode === "list" ? "bg-cinema-blue text-white" : "text-gray-400 hover:text-white"}`}
                >
                  <List className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Movies Display */}
            {moviesLoading ? (
              <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-cinema-blue"></div>
              </div>
            ) : transformedMovies.length > 0 ? (
              viewMode === "grid" ? (
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-4">
                  {transformedMovies.map((movie) => (
                    <Link
                      key={movie.id}
                      to={`/movie/${movie.id}`}
                      className="group block"
                    >
                      <div className="relative overflow-hidden rounded-lg bg-cinema-dark border border-cinema-blue/20 hover:border-cinema-blue/40 transition-all duration-300">
                        <div className="aspect-[2/3] overflow-hidden">
                          {movie.poster && movie.poster !== '/placeholder.svg' ? (
                            <img
                              src={movie.poster}
                              alt={movie.title}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                          ) : (
                            <div className="w-full h-full bg-gradient-to-br from-cinema-blue/20 to-cinema-purple/20 flex items-center justify-center">
                              <span className="text-cinema-blue text-2xl font-bold">
                                {movie.title.charAt(0).toUpperCase()}
                              </span>
                            </div>
                          )}
                        </div>
                        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300">
                          <div className="absolute bottom-0 left-0 right-0 p-4">
                            <h3 className="text-white font-semibold text-sm line-clamp-2">
                              {movie.title}
                            </h3>
                            <div className="flex items-center space-x-2 mt-1">
                              <span className="text-yellow-400 text-xs">★</span>
                              <span className="text-white text-xs">{movie.rating.toFixed(1)}</span>
                              <span className="text-gray-400 text-xs">•</span>
                              <span className="text-gray-400 text-xs">{movie.year}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="space-y-4">
                  {transformedMovies.map((movie) => (
                    <Link
                      key={movie.id}
                      to={`/movie/${movie.id}`}
                      className="group block"
                    >
                      <div className="bg-cinema-dark rounded-lg border border-cinema-blue/20 hover:border-cinema-blue/40 transition-all duration-300 p-4">
                        <div className="flex space-x-4">
                          <div className="flex-shrink-0 w-20 h-28 rounded-lg overflow-hidden bg-cinema-darker">
                            {movie.poster && movie.poster !== '/placeholder.svg' ? (
                              <img
                                src={movie.poster}
                                alt={movie.title}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="w-full h-full bg-gradient-to-br from-cinema-blue/20 to-cinema-purple/20 flex items-center justify-center">
                                <span className="text-cinema-blue text-lg font-bold">
                                  {movie.title.charAt(0).toUpperCase()}
                                </span>
                              </div>
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <h3 className="text-white font-semibold text-lg line-clamp-2 group-hover:text-cinema-blue transition-colors">
                              {movie.title}
                            </h3>
                            <div className="flex items-center space-x-4 mt-2 text-sm text-gray-400">
                              <div className="flex items-center space-x-1">
                                <span className="text-yellow-400">★</span>
                                <span>{movie.rating.toFixed(1)}</span>
                              </div>
                              <span>•</span>
                              <span>{movie.year}</span>
                              <span>•</span>
                              <span>{movie.duration}</span>
                            </div>
                            <p className="text-gray-400 text-sm mt-2 line-clamp-2">
                              Experience this {selectedCategory.toLowerCase()} movie with stunning visuals and compelling storytelling.
                            </p>
                          </div>
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )
            ) : (
              <div className="text-center py-12">
                <div className="w-16 h-16 mx-auto mb-4 bg-cinema-blue/20 rounded-full flex items-center justify-center">
                  <Film className="w-8 h-8 text-cinema-blue" />
                </div>
                <h3 className="text-xl font-semibold text-white mb-2">
                  No movies found
                </h3>
                <p className="text-gray-400">
                  There are no movies in the {selectedCategory} category yet.
                </p>
              </div>
            )}
          </div>
        )}

        {/* No Categories Available */}
        {!selectedCategory && categories.length === 0 && (
          <div className="text-center py-12">
            <div className="w-16 h-16 mx-auto mb-4 bg-cinema-blue/20 rounded-full flex items-center justify-center">
              <Film className="w-8 h-8 text-cinema-blue" />
            </div>
            <h3 className="text-xl font-semibold text-white mb-2">
              No categories available
            </h3>
            <p className="text-gray-400">
              Categories will appear here once movies are added with different categories.
            </p>
          </div>
        )}
      </div>
    </div>
  );
};

export default Categories;
