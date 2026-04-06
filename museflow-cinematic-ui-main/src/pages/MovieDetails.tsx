import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Play, Plus, Share2, Download, Heart, Star, Clock, Calendar } from "lucide-react";
import { Button } from "@/components/ui/button";
import Header from "@/components/Header";
import MovieCarousel from "@/components/MovieCarousel";
import { useQuery } from "@tanstack/react-query";
import apiService, { Movie } from "@/services/api";
import { appendActivityEvent } from "@/lib/activity";
import { toast } from "sonner";
import Swal from "sweetalert2";
import { useLanguage } from "@/contexts/LanguageContext";

const MovieDetails = () => {
  const { t } = useLanguage();
  const { id } = useParams();
  const [isLiked, setIsLiked] = useState(false);
  const [isInList, setIsInList] = useState(false);

  const { data: movie, isLoading, error } = useQuery({
    queryKey: ["movie", id],
    queryFn: () => apiService.getMovie(Number(id)),
    enabled: !!id,
  });

  const { data: relatedMovies = [] } = useQuery({
    queryKey: ["movies"],
    queryFn: () => apiService.getMovies(),
  });

  // Transform movie data to match expected format
  const transformedMovie = movie ? {
    id: movie.id.toString(),
    title: movie.title,
    poster: apiService.getThumbnailUrl(movie),
    backdrop: apiService.getThumbnailUrl(movie), // Use thumbnail as backdrop for now
    rating: Number(movie.rating) || 0,
    year: movie.year?.toString() || "",
    duration: movie.duration || "2h", // Use real duration or default
    category: movie.category || "Unknown",
    description: movie.description || "No description available for this movie.", // Use real description
    director: movie.director || null, // Use real director or null
    cast: movie.cast || [], // Use real cast or empty array
    genres: [movie.category || "Drama"],
    language: movie.language || null, // Use real language or null
    country: movie.country || null // Use real country or null
  } : null;

  useEffect(() => {
    if (!transformedMovie?.id) return;
    appendActivityEvent({
      t: "view",
      movieId: transformedMovie.id,
      meta: {
        category: transformedMovie.category,
        rating: transformedMovie.rating,
        year: transformedMovie.year,
      },
    });
  }, [transformedMovie?.id]);

  const transformedRelatedMovies = relatedMovies
    .filter(m => m.id !== Number(id))
    .slice(0, 5)
    .map(movie => ({
      id: movie.id.toString(),
      title: movie.title,
      poster: apiService.getThumbnailUrl(movie),
      rating: Number(movie.rating) || 0,
      year: movie.year?.toString() || "",
      duration: "2h",
      category: movie.category || "Unknown",
    }));

  if (error) {
    console.error("Failed to fetch movie details:", error);
  }

  const handleDownload = async () => {
    const videoUrl = movie?.videoUrl;
    if (!videoUrl) {
      toast.error("No video available to download.");
      return;
    }
    try {
      toast.info("Preparing download...");
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 20000);

      const res = await fetch("/api/download", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ videoUrl }),
        signal: controller.signal,
      });

      window.clearTimeout(timeout);

      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        const errText = !errJson ? await res.text().catch(() => "") : "";
        throw new Error(String((errJson as any)?.error || errText || "Download failed"));
      }
      const data = (await res.json().catch(() => null)) as any;
      const resolvedUrl = String(data?.url || "").trim();
      if (!resolvedUrl) {
        throw new Error("Could not extract video URL");
      }

      const isM3u8 = /\.m3u8($|[?#])/i.test(resolvedUrl);
      if (isM3u8) {
        const result = await Swal.fire({
          icon: "info",
          title: "Stream link detected (.m3u8)",
          text: "This source is an HLS stream (.m3u8). It can't be downloaded as a single movie file from the browser. Click Open to play it, or use a direct .mp4 link for downloads.",
          showCancelButton: true,
          confirmButtonText: "Open",
          cancelButtonText: "Cancel",
        });
        if (result.isConfirmed) {
          window.location.assign(resolvedUrl);
        }
        return;
      }

      const downloadUrl = `/api/download?url=${encodeURIComponent(resolvedUrl)}`;
      const win = window.open(downloadUrl, "_blank", "noopener,noreferrer");
      if (!win) {
        const result = await Swal.fire({
          icon: "warning",
          title: "Popup blocked",
          text: "Your browser blocked the download window. Click Continue to start the download in the same tab, or allow popups for a new tab.",
          showCancelButton: true,
          confirmButtonText: "Continue",
          cancelButtonText: "Cancel",
        });
        if (result.isConfirmed) {
          window.location.assign(downloadUrl);
          toast.success("Starting download...");
        }
        return;
      }
      toast.success("Download link opened!");
    } catch (err: any) {
      if (String(err?.name || "") === "AbortError") {
        toast.error("Download timed out. Please try again.");
        return;
      }
      toast.error(err?.message || "Download failed");
    }
  };

  if (!transformedMovie) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-4">{t("movieNotFound")}</h1>
          <Link to="/">
            <Button>{t("back")}</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      {/* Hero Section with Backdrop */}
      <div className="relative h-[70vh] w-full">
        <div 
          className="absolute inset-0 bg-cover bg-center"
          style={{ 
            backgroundImage: `url(${transformedMovie.backdrop})`,
            filter: "brightness(0.3) blur(2px)"
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-r from-black via-black/70 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-transparent" />
      </div>

      {/* Content */}
      <div className="container mx-auto px-4 -mt-96 relative z-10">
        <div className="flex flex-col md:flex-row gap-8 mb-12">
          {/* Poster */}
          <motion.div
            initial={{ opacity: 0, x: -50 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6 }}
            className="flex-shrink-0"
          >
            <img 
              src={transformedMovie.poster} 
              alt={transformedMovie.title}
              className="w-full md:w-80 rounded-lg shadow-2xl"
            />
          </motion.div>

          {/* Info */}
          <motion.div
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.2 }}
            className="flex-1"
          >
            <h1 className="text-4xl md:text-6xl font-bold mb-4">{transformedMovie.title}</h1>

            <div className="flex flex-wrap items-center gap-4 mb-6">
              <div className="flex items-center space-x-2 px-4 py-2 bg-cinema-blue/20 rounded-lg">
                <Star className="h-5 w-5 text-yellow-500 fill-yellow-500" />
                <span className="text-xl font-bold">{transformedMovie.rating}</span>
              </div>
              <div className="flex items-center space-x-2 text-gray-300">
                <Calendar className="h-5 w-5" />
                <span>{transformedMovie.year}</span>
              </div>
              <div className="flex items-center space-x-2 text-gray-300">
                <Clock className="h-5 w-5" />
                <span>{transformedMovie.duration}</span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 mb-6">
              {transformedMovie.genres.map((genre) => (
                <span key={genre} className="px-3 py-1 bg-cinema-dark border border-cinema-blue/30 rounded-full text-sm">
                  {genre}
                </span>
              ))}
            </div>

            <p className="text-gray-300 text-lg mb-8 leading-relaxed">
              {transformedMovie.description}
            </p>

            <div className="flex flex-wrap gap-4 mb-8">
              <Link to={`/watch/${id}`} className="flex-1 md:flex-none">
                <Button size="lg" className="w-full md:w-auto bg-cinema-blue hover:bg-cinema-blue-glow px-8">
                  <Play className="h-5 w-5 mr-2" />
                  {t("watchNow")}
                </Button>
              </Link>
              <Button 
                size="lg" 
                variant="outline" 
                className="border-white/20 hover:border-cinema-blue hover:bg-white/10"
                onClick={handleDownload}
              >
                <Download className="h-5 w-5 mr-2" />
                Download
              </Button>
              <Button 
                size="lg" 
                variant="outline"
                onClick={() => setIsInList(!isInList)}
                className={`border-white/20 hover:border-cinema-blue ${isInList ? 'bg-cinema-blue/20 border-cinema-blue' : ''}`}
              >
                <Plus className="h-5 w-5" />
              </Button>
              <Button 
                size="lg" 
                variant="outline"
                onClick={() => setIsLiked(!isLiked)}
                className={`border-white/20 hover:border-cinema-blue ${isLiked ? 'bg-red-500/20 border-red-500' : ''}`}
              >
                <Heart className={`h-5 w-5 ${isLiked ? 'fill-red-500 text-red-500' : ''}`} />
              </Button>
              <Button 
                size="lg" 
                variant="outline"
                className="border-white/20 hover:border-cinema-blue hover:bg-white/10"
              >
                <Share2 className="h-5 w-5" />
              </Button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-gray-400">Director:</span>
                <span className="ml-2 text-white">{transformedMovie.director}</span>
              </div>
              <div>
                <span className="text-gray-400">Language:</span>
                <span className="ml-2 text-white">{transformedMovie.language}</span>
              </div>
              <div>
                <span className="text-gray-400">Country:</span>
                <span className="ml-2 text-white">{transformedMovie.country}</span>
              </div>
            </div>
          </motion.div>
        </div>

        {/* Cast Section */}
        <motion.div
          initial={{ opacity: 0, y: 50 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4 }}
          className="mb-12"
        >
          <h2 className="text-3xl font-bold mb-6">Cast</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            {transformedMovie.cast.map((actor) => (
              <div key={actor.name} className="text-center">
                <div className="relative mb-3 overflow-hidden rounded-lg aspect-square">
                  <img 
                    src={actor.image} 
                    alt={actor.name}
                    className="w-full h-full object-cover hover:scale-110 transition-transform duration-300"
                  />
                </div>
                <h3 className="font-semibold">{actor.name}</h3>
                <p className="text-sm text-gray-400">{actor.role}</p>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Related Movies */}
        <motion.div
          initial={{ opacity: 0, y: 50 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.6 }}
        >
          <MovieCarousel title="You May Also Like" movies={transformedRelatedMovies} />
        </motion.div>
      </div>

      {/* Footer */}
      <footer className="bg-cinema-darker py-12 mt-20">
        <div className="container mx-auto px-4 text-center text-gray-400 text-sm">
          <p>&copy; 2024 MusingaFilm. All rights reserved. developed by musinga</p>
        </div>
      </footer>
    </div>
  );
};

export default MovieDetails;
