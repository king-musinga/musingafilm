import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Heart, Film, Download } from "lucide-react";
import Header from "@/components/Header";
import { Button } from "@/components/ui/button";
import apiService, { Movie } from "@/services/api";
import { Link } from "react-router-dom";
import { toast } from "sonner";

const MyList = () => {
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: ["watchlist"],
    queryFn: () => apiService.getWatchlist(),
  });

  const handleDownload = async (movie: Movie) => {
    const videoUrl = movie.videoUrl;
    if (!videoUrl) {
      toast.error("No video available to download.");
      return;
    }
    try {
      toast.info("Preparing download...");
      const res = await fetch("/api/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ videoUrl }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error || "Download failed");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${movie.title || "video"}.mp4`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success("Download started!");
    } catch (err: any) {
      toast.error(err?.message || "Download failed");
    }
  };

  const watchlistMovies: Movie[] = Array.isArray(data)
    ? (data
        .map((item: any) => {
          if (item?.movie) return item.movie as Movie;
          return item as Movie;
        })
        .filter(Boolean) as Movie[])
    : [];

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <div className="container mx-auto px-4 py-10">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="flex items-center justify-between gap-4 mb-8"
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-cinema-blue/30 to-cinema-purple/30 border border-cinema-blue/25 flex items-center justify-center">
              <Heart className="w-5 h-5 text-cinema-blue" />
            </div>
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-white">My List</h1>
              <p className="text-sm text-gray-400">Your watchlist movies</p>
            </div>
          </div>

          <Button
            variant="outline"
            className="border-white/15 hover:border-cinema-blue/40"
            onClick={() => refetch()}
            disabled={isFetching}
          >
            {isFetching ? "Refreshing..." : "Refresh"}
          </Button>
        </motion.div>

        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-cinema-blue"></div>
          </div>
        ) : error ? (
          <div className="text-center py-20">
            <h2 className="text-xl font-semibold text-white mb-2">Failed to load your list</h2>
            <p className="text-gray-400 mb-2">Please try again.</p>
            <p className="text-xs text-gray-500 mb-6 break-words max-w-2xl mx-auto">
              {error instanceof Error ? error.message : "Unknown error"}
            </p>
            <Button className="bg-cinema-blue hover:bg-cinema-blue/80" onClick={() => refetch()}>
              Retry
            </Button>
          </div>
        ) : watchlistMovies.length === 0 ? (
          <div className="text-center py-20">
            <Film className="w-14 h-14 text-gray-600 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-white mb-2">Your list is empty</h2>
            <p className="text-gray-400 mb-6">Add movies to your watchlist and they will appear here.</p>
            <Link to="/movies">
              <Button className="bg-cinema-blue hover:bg-cinema-blue/80">Browse Movies</Button>
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {watchlistMovies.map((movie, index) => {
              const poster = apiService.getThumbnailUrl(movie);
              const rating = Number(movie.rating) || 0;

              return (
                <motion.div
                  key={movie.id}
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.35, delay: index * 0.04 }}
                  className="group bg-cinema-darker/40 border border-cinema-blue/10 hover:border-cinema-blue/30 rounded-xl overflow-hidden"
                >
                  <Link to={`/movie/${movie.id}`} className="block">
                    <div className="relative aspect-[2/3] overflow-hidden">
                      <img
                        src={poster}
                        alt={movie.title}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />
                      {/* Download button overlay */}
                      <div className="absolute top-2 right-2 z-10">
                        <Button
                          size="sm"
                          variant="secondary"
                          className="bg-black/60 hover:bg-black/80 border border-white/20 text-white p-2"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            handleDownload(movie);
                          }}
                          title="Download"
                        >
                          <Download className="w-4 h-4" />
                        </Button>
                      </div>
                      <div className="absolute bottom-3 left-3 right-3">
                        <div className="flex items-center justify-between text-xs text-gray-200">
                          <span className="px-2 py-1 rounded bg-black/40 border border-white/10">
                            {movie.year || ""}
                          </span>
                          <span className="px-2 py-1 rounded bg-black/40 border border-white/10">
                            ⭐ {rating.toFixed(1)}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="p-4">
                      <h3 className="font-semibold text-white line-clamp-1">{movie.title}</h3>
                      <p className="text-sm text-gray-400 line-clamp-1 mt-1">{movie.category || ""}</p>
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default MyList;
