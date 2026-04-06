import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import apiService, { Movie } from "@/services/api";
import Header from "@/components/Header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Film, Grid3x3, List, Search, Star } from "lucide-react";

const Movies = () => {
  const { data: movies = [], isLoading, error } = useQuery({
    queryKey: ["movies"],
    queryFn: () => apiService.getMovies(),
  });

  const [query, setQuery] = useState("");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return movies;
    return movies.filter((m: Movie) => {
      const title = String(m.title || "").toLowerCase();
      const desc = String(m.description || "").toLowerCase();
      const cat = String(m.category || "").toLowerCase();
      return title.includes(q) || desc.includes(q) || cat.includes(q);
    });
  }, [movies, query]);

  const transformMovie = (movie: Movie) => ({
    id: movie.id.toString(),
    title: movie.title,
    description: movie.description,
    poster: apiService.getThumbnailUrl(movie),
    rating: Number(movie.rating) || 0,
    year: movie.year?.toString() || "",
    duration: "2h",
    category: movie.category || "Unknown",
  });

  const items = filtered.map(transformMovie);

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <div className="container mx-auto px-4 py-8">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl md:text-4xl font-bold text-white mb-2 flex items-center gap-2">
              <Film className="w-7 h-7 text-cinema-blue" />
              Movies
            </h1>
            <p className="text-gray-400">
              Browse all movies. Use search and switch view mode.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 sm:items-center">
            <div className="relative">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search movies..."
                className="pl-9 bg-cinema-darker/50 border-cinema-blue/20 text-white placeholder:text-gray-500 focus:border-cinema-blue focus:ring-cinema-blue/20"
              />
            </div>

            <div className="flex gap-2">
              <Button
                type="button"
                variant={viewMode === "grid" ? "default" : "outline"}
                onClick={() => setViewMode("grid")}
                className={
                  viewMode === "grid"
                    ? "bg-cinema-blue hover:bg-cinema-blue/90"
                    : "border-cinema-blue/30 text-gray-200"
                }
              >
                <Grid3x3 className="w-4 h-4 mr-2" />
                Grid
              </Button>
              <Button
                type="button"
                variant={viewMode === "list" ? "default" : "outline"}
                onClick={() => setViewMode("list")}
                className={
                  viewMode === "list"
                    ? "bg-cinema-blue hover:bg-cinema-blue/90"
                    : "border-cinema-blue/30 text-gray-200"
                }
              >
                <List className="w-4 h-4 mr-2" />
                List
              </Button>
            </div>
          </div>
        </div>

        {isLoading && (
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-cinema-blue" />
          </div>
        )}

        {!isLoading && error && (
          <div className="bg-red-500/10 border border-red-500/30 text-red-300 p-4 rounded-lg">
            Failed to load movies.
          </div>
        )}

        {!isLoading && !error && items.length === 0 && (
          <div className="bg-cinema-darker/50 border border-cinema-blue/20 text-gray-300 p-6 rounded-lg">
            No movies found.
          </div>
        )}

        {!isLoading && !error && items.length > 0 && viewMode === "grid" && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {items.map((m) => (
              <Link
                key={m.id}
                to={`/movie/${m.id}`}
                className="group bg-gradient-to-b from-cinema-dark to-cinema-darker rounded-lg overflow-hidden border border-cinema-blue/10 hover:border-cinema-blue/40 transition-colors"
              >
                <div className="aspect-[2/3] bg-cinema-black overflow-hidden">
                  <img
                    src={m.poster}
                    alt={m.title}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    loading="lazy"
                  />
                </div>
                <div className="p-3">
                  <div className="text-white font-semibold line-clamp-1">{m.title}</div>
                  <div className="mt-1 flex items-center justify-between text-xs text-gray-400">
                    <span className="line-clamp-1">{m.category}</span>
                    <span className="flex items-center gap-1 text-gray-300">
                      <Star className="w-3 h-3 text-cinema-blue" />
                      {m.rating.toFixed(1)}
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}

        {!isLoading && !error && items.length > 0 && viewMode === "list" && (
          <div className="space-y-3">
            {items.map((m) => (
              <Link
                key={m.id}
                to={`/movie/${m.id}`}
                className="group flex gap-4 p-3 rounded-lg border border-cinema-blue/10 hover:border-cinema-blue/40 bg-gradient-to-r from-cinema-dark to-cinema-darker transition-colors"
              >
                <img
                  src={m.poster}
                  alt={m.title}
                  className="w-20 h-28 object-cover rounded-md flex-shrink-0"
                  loading="lazy"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-3">
                    <div className="text-white font-semibold truncate">{m.title}</div>
                    <div className="flex items-center gap-1 text-sm text-gray-300">
                      <Star className="w-4 h-4 text-cinema-blue" />
                      {m.rating.toFixed(1)}
                    </div>
                  </div>
                  <div className="text-sm text-gray-400 mt-1">
                    {m.year ? `${m.year} • ` : ""}{m.category}
                  </div>
                  <div className="text-sm text-gray-400 mt-2 line-clamp-2">
                    {m.description}
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Movies;
