import { useEffect, useState, useMemo, useRef } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { motion, useReducedMotion } from "framer-motion";
import { Search, Filter, Grid, List, SlidersHorizontal, Bell, Home, Heart, Play, Info, Star } from "lucide-react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/ui/select";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator } from "../components/ui/dropdown-menu";
import MovieCard from "../components/MovieCard";
import MovieCarousel from "../components/MovieCarousel";
import Notifications from "../components/Notifications";
import { useQuery } from "@tanstack/react-query";
import { API_BASE } from "@/config/api";

interface Movie {
  id: string;
  title: string;
  poster: string;
  rating: number;
  year: string;
  duration?: string;
  category?: string;
  trailer?: string;
}

const normalizeText = (value: unknown) => {
  try {
    return String(value ?? "")
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim()
      .replace(/\s+/g, " ");
  } catch {
    return String(value ?? "").toLowerCase().trim().replace(/\s+/g, " ");
  }
};

const matchesQuery = (movie: Movie, rawQuery: string) => {
  const q = normalizeText(rawQuery);
  if (!q) return true;
  const terms = q.split(" ").filter(Boolean);
  if (terms.length === 0) return true;

  const haystack = normalizeText(`${movie.title} ${movie.category || ""} ${movie.year || ""}`);
  return terms.every((t) => haystack.includes(t));
};

const Movies = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const reduceMotion = useReducedMotion();
  const [searchTerm, setSearchTerm] = useState(searchParams.get("q") || "");
  const [selectedCategory, setSelectedCategory] = useState(searchParams.get("category") || "");
  const [sortBy, setSortBy] = useState("title");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [showMyList, setShowMyList] = useState(searchParams.get("mylist") === "1");
  const [showNotifications, setShowNotifications] = useState(false);
  const syncingFromUrlRef = useRef(false);

  useEffect(() => {
    syncingFromUrlRef.current = true;
    setSearchTerm(searchParams.get("q") || "");
    setSelectedCategory(searchParams.get("category") || "");
    setShowMyList(searchParams.get("mylist") === "1");
  }, [searchParams]);

  // Fetch notifications
  const { data: notificationsData = [] } = useQuery({
    queryKey: ["notifications"],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/notifications`);
      if (!res.ok) throw new Error("Failed to load notifications");
      return res.json();
    },
  });

  const unreadCount = (Array.isArray(notificationsData) ? notificationsData : notificationsData.notifications || [])
    ?.filter((n: any) => !n?.is_read).length || 0;

  // Fetch movies from API with search support
  const { data: apiMovies = [], isLoading, isError } = useQuery({
    queryKey: ["movies", searchTerm, selectedCategory],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (searchTerm) params.set("q", searchTerm);
      if (selectedCategory) params.set("category", selectedCategory);
      
      const url = `${API_BASE}/movies/search${params.toString() ? '?' + params.toString() : ''}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error("Failed to load movies");
      return res.json();
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Transform API data to match Movie interface
  const movies: Movie[] = useMemo(() => {
    return apiMovies.map((movie: any) => ({
      id: String(movie.id),
      title: movie.title,
      poster: movie.posterUrl || `https://picsum.photos/seed/${movie.title}/300/450.jpg`,
      rating: Number(movie.rating || 0),
      year: String(movie.year || ""),
      category: movie.category || undefined,
      trailer: movie.videoUrl || undefined
    }));
  }, [apiMovies]);

  // Fetch categories from API
  const { data: categoriesData = [] } = useQuery({
    queryKey: ["categories"],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/categories`);
      if (!res.ok) throw new Error("Failed to load categories");
      return res.json();
    },
    staleTime: 10 * 60 * 1000, // 10 minutes
  });

  const categories = useMemo(() => {
    return Array.isArray(categoriesData) ? categoriesData.sort((a, b) => a.localeCompare(b)) : [];
  }, [categoriesData]);

  const categoriesMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const cat of categories) {
      const raw = String(cat || "").trim();
      if (!raw) continue;
      const key = normalizeText(raw);
      if (!key) continue;
      if (!map.has(key)) map.set(key, raw);
    }
    return map;
  }, [categories]);

  useEffect(() => {
    const key = normalizeText(selectedCategory);
    if (!key) return;
    const canonical = categoriesMap.get(key);
    if (canonical && canonical !== selectedCategory) {
      setSelectedCategory(canonical);
    }
  }, [selectedCategory, categoriesMap]);

  const filteredMovies = useMemo(() => {
    let filtered = [...movies];

    // Filter by My List
    if (showMyList) {
      try {
        const myList = JSON.parse(localStorage.getItem("myList") || "[]");
        const myListIds = new Set(myList.map((m: any) => m.id));
        filtered = filtered.filter((movie) => myListIds.has(movie.id));
      } catch {
        filtered = [];
      }
    }

    // Sort movies
    filtered.sort((a, b) => {
      switch (sortBy) {
        case "title":
          return a.title.localeCompare(b.title);
        case "rating":
          return b.rating - a.rating;
        case "year":
          return parseInt(b.year) - parseInt(a.year);
        case "category":
          return (a.category || "").localeCompare(b.category || "");
        default:
          return 0;
      }
    });

    return filtered;
  }, [movies, sortBy, showMyList]);

  // Update URL params when filters change
  useEffect(() => {
    if (syncingFromUrlRef.current) {
      syncingFromUrlRef.current = false;
      return;
    }
    const params = new URLSearchParams();
    if (searchTerm) params.set("q", searchTerm);
    if (selectedCategory) params.set("category", selectedCategory);
    if (showMyList) params.set("mylist", "1");
    setSearchParams(params);
  }, [searchTerm, selectedCategory, showMyList, setSearchParams]);

  const featuredMovies = movies.slice(0, 10);
  const recentMovies = movies.slice(0, 8);
  const topRatedMovies = [...movies]
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 8);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-cinema-dark relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/20 via-transparent to-black/30" />
        <div className="relative container mx-auto px-3 md:px-4 py-6 md:py-10">
          <div className="flex items-center justify-between mb-6 md:mb-8">
            <div>
              <div className="h-7 w-40 md:h-9 md:w-56 bg-white/10 rounded-lg animate-pulse" />
              <div className="h-4 w-64 md:w-80 bg-white/10 rounded mt-3 animate-pulse" />
            </div>
            <div className="flex items-center gap-2">
              <div className="h-9 w-24 bg-white/10 rounded-md animate-pulse" />
              <div className="h-9 w-32 bg-white/10 rounded-md animate-pulse" />
            </div>
          </div>

          <div className="mb-6 md:mb-8">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="h-11 w-full lg:max-w-md bg-white/10 rounded-lg animate-pulse" />
              <div className="flex flex-wrap gap-2 md:gap-3 items-center">
                <div className="h-10 w-36 md:w-48 bg-white/10 rounded-lg animate-pulse" />
                <div className="h-10 w-40 bg-white/10 rounded-lg animate-pulse" />
                <div className="h-10 w-20 bg-white/10 rounded-lg animate-pulse" />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-3 xs:grid-cols-4 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-7 xl:grid-cols-8 gap-2 md:gap-3">
            {Array.from({ length: 18 }).map((_, i) => (
              <div key={i} className="group">
                <div className="aspect-[2/3] rounded-xl bg-white/10 ring-1 ring-white/10 animate-pulse" />
                <div className="h-3 w-3/4 bg-white/10 rounded mt-3 animate-pulse" />
                <div className="h-3 w-1/2 bg-white/10 rounded mt-2 animate-pulse" />
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="min-h-screen bg-cinema-dark relative overflow-hidden flex items-center justify-center">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/40" />
        <div className="relative mx-4 w-full max-w-lg rounded-2xl border border-white/10 bg-white/5 backdrop-blur-md shadow-[0_18px_60px_rgba(0,0,0,0.45)] p-6 md:p-8 text-center">
          <div className="text-white text-xl font-semibold">Failed to load movies</div>
          <div className="text-gray-300 mt-2">Please try again.</div>
        </div>
      </div>
    );
  }

  if (movies.length === 0) {
    return (
      <div className="min-h-screen bg-cinema-dark relative overflow-hidden flex items-center justify-center">
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/40" />
        <div className="relative mx-4 w-full max-w-lg rounded-2xl border border-white/10 bg-white/5 backdrop-blur-md shadow-[0_18px_60px_rgba(0,0,0,0.45)] p-6 md:p-8 text-center">
          <div className="text-white text-xl font-semibold">No movies available</div>
          <div className="text-gray-300 mt-2">Upload movies to start building your library.</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-cinema-dark relative overflow-hidden">
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/40" />
      {/* Header with Notifications */}
      <div className="sticky top-0 z-40 bg-cinema-dark/80 backdrop-blur-md border-b border-white/10 shadow-[0_10px_40px_rgba(0,0,0,0.35)]">
        <div className="container mx-auto px-3 md:px-4 py-3 md:py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3 md:gap-4">
              <Link to="/" className="text-white hover:text-cinema-blue transition-colors">
                <Home className="h-5 w-5 md:h-6 md:w-6" />
              </Link>
              <h1 className="text-xl md:text-2xl lg:text-3xl font-bold text-white">
                {showMyList ? "My List" : "Movies"}
              </h1>
            </div>
            <div className="flex items-center gap-2 md:gap-4">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowMyList(!showMyList)}
                className={`text-white hover:bg-cinema-gray ${showMyList ? 'bg-cinema-gray' : ''}`}
              >
                <Heart className={`h-4 w-4 md:h-5 md:w-5 ${showMyList ? 'fill-red-500 text-red-500' : ''}`} />
                <span className="hidden sm:inline ml-1 md:ml-2">My List</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowNotifications(true)}
                className="text-white hover:bg-cinema-gray relative"
              >
                <Bell className="h-4 w-4 md:h-5 md:w-5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full h-4 w-4 md:h-5 md:w-5 flex items-center justify-center">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
                <span className="hidden sm:inline ml-1 md:ml-2">Notifications</span>
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="relative container mx-auto px-3 md:px-4 py-4 md:py-8">
        {/* Page Description */}
        <motion.div
          initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-6 md:mb-8"
        >
          <p className="text-gray-300 text-sm md:text-base">
            {showMyList 
              ? "Your personal collection of saved movies"
              : `Discover from ${movies.length} amazing movies`}
          </p>
        </motion.div>

        {/* Show featured content only when not filtering */}
        {!searchTerm && !selectedCategory && !showMyList && (
          <div className="space-y-12 mb-12">
            <MovieCarousel title="Featured Movies" movies={featuredMovies} />
            <MovieCarousel title="Recently Added" movies={recentMovies} />
            <MovieCarousel title="Top Rated" movies={topRatedMovies} />
          </div>
        )}

        {/* Filters and Search */}
        <motion.div
          initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: reduceMotion ? 0 : 0.08, duration: reduceMotion ? 0 : 0.35, ease: "easeOut" }}
          className="mb-6 md:mb-8"
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between rounded-2xl border border-white/10 bg-white/5 backdrop-blur-md shadow-[0_18px_60px_rgba(0,0,0,0.35)] p-3 md:p-4">
            {/* Search Bar */}
            <div className="relative flex-1 w-full lg:max-w-md">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4 md:h-5 md:w-5" />
              <Input
                type="text"
                placeholder="Search movies..."
                className="pl-10 bg-black/35 border-white/10 text-white placeholder-gray-400 text-sm md:text-base focus-visible:ring-cinema-blue/50"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>

            {/* Filter Controls */}
            <div className="flex flex-wrap gap-2 md:gap-3 items-center">
              {/* Category Filter */}
              <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                <SelectTrigger className="w-36 md:w-48 bg-black/35 border-white/10 text-white text-sm md:text-base focus:ring-cinema-blue/50">
                  <SelectValue placeholder="All Categories" />
                </SelectTrigger>
                <SelectContent className="bg-cinema-gray border-white/10">
                  <SelectItem value="">All Categories</SelectItem>
                  {categories.map((category) => (
                    <SelectItem key={category} value={category}>
                      {category}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>

              {/* Sort By */}
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" className="bg-black/35 border-white/10 text-white hover:bg-white/10 text-sm md:text-base px-2 md:px-3">
                    <SlidersHorizontal className="h-4 w-4 mr-1 md:mr-2" />
                    <span className="hidden xs:inline">Sort: {sortBy.charAt(0).toUpperCase() + sortBy.slice(1)}</span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="bg-cinema-gray border-white/10">
                  <DropdownMenuItem onClick={() => setSortBy("title")}>Title</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setSortBy("rating")}>Rating</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setSortBy("year")}>Year</DropdownMenuItem>
                  <DropdownMenuItem onClick={() => setSortBy("category")}>Category</DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>

              {/* View Mode */}
              <div className="flex bg-black/35 border border-white/10 rounded-xl p-1">
                <Button
                  variant={viewMode === "grid" ? "default" : "ghost"}
                  size="sm"
                  onClick={() => setViewMode("grid")}
                  className="text-white h-8 w-8 md:h-9 md:w-9 p-0"
                >
                  <Grid className="h-4 w-4" />
                </Button>
                <Button
                  variant={viewMode === "list" ? "default" : "ghost"}
                  size="sm"
                  onClick={() => setViewMode("list")}
                  className="text-white h-8 w-8 md:h-9 md:w-9 p-0"
                >
                  <List className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Results Count */}
        <motion.div
          initial={reduceMotion ? { opacity: 1 } : { opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: reduceMotion ? 0 : 0.15, duration: reduceMotion ? 0 : 0.3 }}
          className="mb-6"
        >
          <p className="text-gray-300">
            {filteredMovies.length} {filteredMovies.length === 1 ? "movie" : "movies"} found
          </p>
        </motion.div>

        {/* Movies Grid/List */}
        {filteredMovies.length > 0 ? (
          <motion.div
            initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: reduceMotion ? 0 : 0.2, duration: reduceMotion ? 0 : 0.35, ease: "easeOut" }}
            className={
              viewMode === "grid"
                ? "grid grid-cols-3 xs:grid-cols-4 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-7 xl:grid-cols-8 gap-2 md:gap-3"
                : "space-y-3 md:space-y-4"
            }
          >
            {filteredMovies.map((movie, index) => (
              <motion.div
                key={movie.id}
                initial={reduceMotion ? { opacity: 1 } : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: reduceMotion ? 0 : Math.min(0.06 * index, 0.4), duration: reduceMotion ? 0 : 0.35, ease: "easeOut" }}
                className={viewMode === "list" ? "flex items-center space-x-4 p-4 bg-white/5 border border-white/10 rounded-2xl backdrop-blur-sm shadow-[0_14px_45px_rgba(0,0,0,0.28)]" : ""}
              >
                {viewMode === "grid" ? (
                  <MovieCard {...movie} />
                ) : (
                  <>
                    <Link to={`/watch/${movie.id}`} className="block">
                      <div className="flex items-center space-x-3 md:space-x-4 p-3 md:p-4 bg-black/20 rounded-2xl hover:bg-white/10 transition-colors border border-white/10">
                        <img
                          src={movie.poster}
                          alt={movie.title}
                          className="w-16 h-24 md:w-20 md:h-28 object-cover rounded-lg flex-shrink-0"
                          onError={(e) => {
                            const target = e.target as HTMLImageElement;
                            target.src = `https://picsum.photos/seed/${movie.title}/80/120.jpg`;
                          }}
                        />
                        <div className="flex-1 min-w-0">
                          <h3 className="text-white font-semibold text-sm md:text-base lg:text-lg leading-tight">{movie.title}</h3>
                          <div className="flex flex-wrap items-center gap-2 md:gap-3 text-xs md:text-sm text-gray-400 mb-2">
                            {movie.year && <span>{movie.year}</span>}
                            {movie.category && <span>{movie.category}</span>}
                            {movie.duration && <span>{movie.duration}</span>}
                          </div>
                          <div className="flex items-center gap-1">
                            <Star className="h-4 w-4 text-yellow-400 fill-current" />
                            <span className="text-white text-sm md:text-base">{movie.rating.toFixed(1)}</span>
                          </div>
                        </div>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <Link to={`/watch/${movie.id}`} className="w-full sm:w-auto">
                            <Button size="sm" className="bg-cinema-blue hover:bg-cinema-blue-glow w-full sm:w-auto text-sm">
                              <Play className="h-3 w-3 md:h-4 md:w-4 mr-1 md:mr-2" />
                              Play
                            </Button>
                          </Link>
                          <Link to={`/watch/${movie.id}`} className="w-full sm:w-auto">
                            <Button size="sm" variant="outline" className="border-gray-600 text-white w-full sm:w-auto text-sm">
                              <Info className="h-3 w-3 md:h-4 md:w-4 mr-1 md:mr-2" />
                              Details
                            </Button>
                          </Link>
                        </div>
                      </div>
                    </Link>
                  </>
                )}
              </motion.div>
            ))}
          </motion.div>
        ) : (
          <motion.div
            initial={reduceMotion ? { opacity: 1 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            className="text-center py-16"
          >
            <div className="text-gray-400 text-xl mb-4">No movies found</div>
            <p className="text-gray-500">
              Try adjusting your filters or search terms
            </p>
          </motion.div>
        )}
      </div>
    </div>
  );
};

export default Movies;
