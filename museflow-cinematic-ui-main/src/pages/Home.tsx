import TrendingSlideshow from "@/components/TrendingSlideshow";
import MovieCarousel from "@/components/MovieCarousel";
import Header from "@/components/Header";
import Notifications from "@/components/Notifications";
import TrendingMoviesCarousel from "@/components/TrendingMoviesCarousel";
import ParticleBackground from "@/components/ParticleBackground";
import { useQuery } from "@tanstack/react-query";
import apiService from "@/services/api";
import { Movie } from "@/services/api";
import { usePublicSettings } from "@/hooks/usePublicSettings";
import BannerAd from "@/components/ads/BannerAd";
import SidebarAd from "@/components/ads/SidebarAd";
import { useState } from "react";
import { Bell, Search, Filter, Grid, List, SlidersHorizontal, Heart, Facebook, Twitter, Instagram, Youtube, Mail, Phone, MapPin, Play, Film, Popcorn, Tv } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { useLanguage } from "@/contexts/LanguageContext";

const Home = () => {
  const { t } = useLanguage();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [sortBy, setSortBy] = useState("title");
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [showMyList, setShowMyList] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [email, setEmail] = useState("");
  const [isSubscribing, setIsSubscribing] = useState(false);
  const [subscribeStatus, setSubscribeStatus] = useState<"idle" | "success" | "error">("idle");

  const { data: movies = [], isLoading, error } = useQuery({
    queryKey: ["movies"],
    queryFn: () => apiService.getMovies(),
  });

  const { data: continueWatchingMovies = [] } = useQuery({
    queryKey: ["watch-progress"],
    queryFn: () => apiService.getWatchProgress().then(res => res.movies || []),
  });

  const { data: publicSettings } = usePublicSettings();

  const infeedEvery = 8;

  // Handle newsletter subscription
  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!email || !email.includes('@')) {
      setSubscribeStatus("error");
      return;
    }

    setIsSubscribing(true);
    setSubscribeStatus("idle");

    try {
      const baseUrl = import.meta.env.VITE_API_URL || "http://localhost:4001";
      const res = await fetch(`${baseUrl}/api/newsletter/subscribe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({} as any));
        throw new Error(err?.message || "Failed to subscribe");
      }
      
      setSubscribeStatus("success");
      setEmail("");
      
      // Reset success message after 5 seconds
      setTimeout(() => setSubscribeStatus("idle"), 5000);
    } catch (error) {
      setSubscribeStatus("error");
    } finally {
      setIsSubscribing(false);
    }
  };

  // Transform movie data to match expected format
  const transformMovie = (movie: Movie) => ({
    id: movie.id.toString(),
    title: movie.title,
    description: movie.description,
    poster: apiService.getThumbnailUrl(movie),
    rating: Number(movie.rating) || 0,
    year: movie.year?.toString() || "",
    duration: "2h", // Default duration since API doesn't provide it
    category: movie.category || "Unknown",
  });

  // Group movies by category (fallback to all movies if no categories)
  const trendingMovies = movies.slice(0, 6).map(transformMovie);
  const trendingCarouselMovies = movies.slice(0, 14).map((m, idx) => {
    const movie = transformMovie(m);
    return {
      ...movie,
      isTrending: idx < 7,
      isNew: idx % 4 === 0,
      isHD: true,
    };
  });
  const latestMovies = movies.slice(6, 12).map(transformMovie);
  const continueWatching = continueWatchingMovies.map((m: any) => ({
    id: String(m.id),
    title: m.title,
    poster: m.poster,
    backdrop: m.backdrop,
    description: m.description,
    year: m.year,
    duration: m.duration,
    rating: m.rating,
    category: m.category,
    videoUrl: m.videoUrl,
    watchedSeconds: m.watchedSeconds,
    totalSeconds: m.totalSeconds,
    progressPercent: m.progressPercent,
    lastWatchedAt: m.lastWatchedAt,
  }));

  if (error) {
    console.error("Failed to fetch movies:", error);
  }
  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      {/* Trending Movies Slideshow */}
      <TrendingSlideshow movies={trendingMovies} />

      <div className="container mx-auto py-8">
        <div className="flex gap-6">
          <div className="min-w-0 flex-1">
            <TrendingMoviesCarousel title={t("trendingNow")} movies={trendingCarouselMovies} />

            {publicSettings?.adsEnabled && publicSettings?.adBannerUrl ? (
              <div className="mt-6">
                <BannerAd imageUrl={publicSettings.adBannerUrl} />
              </div>
            ) : null}

            <div className="mt-10">
              {(() => {
                const blocks: any[] = [];
                const items = latestMovies;
                for (let i = 0; i < items.length; i++) {
                  if (i > 0 && i % infeedEvery === 0) {
                    blocks.push(
                      <div key={`infeed-ad-${i}`} className="py-2">
                        {publicSettings?.adsEnabled ? (
                          <BannerAd imageUrl={publicSettings?.adBannerUrl} />
                        ) : null}
                      </div>
                    );
                  }
                  blocks.push(
                    <div key={`latest-${i}`} className="py-2">
                      {/* reuse existing carousel for visual consistency */}
                    </div>
                  );
                }
                return null;
              })()}
            </div>
          </div>

          <SidebarAd imageUrl={publicSettings?.adsEnabled ? publicSettings?.adBannerUrl : null} />
        </div>
      </div>

      {/* Movie Carousels */}
      <div className="container mx-auto py-8 space-y-12">
        <MovieCarousel title={t("continueWatching")} movies={continueWatching} />
      </div>

      {/* Footer */}
      <footer className="relative bg-gradient-to-b from-cinema-darker to-cinema-black py-16 mt-20 border-t border-cinema-blue/20 overflow-hidden">
        {/* Particle Background */}
        <ParticleBackground className="opacity-60" />
        
        {/* Gradient Overlay for better text readability */}
        <div className="absolute inset-0 bg-gradient-to-t from-cinema-black via-cinema-black/80 to-transparent" />
        
        <div className="relative z-10 container mx-auto px-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8 mb-12">
            {/* Brand Section */}
            <div className="space-y-4">
              <motion.div 
                className="flex items-center space-x-3"
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
              >
                <div className="w-10 h-10 bg-gradient-to-r from-cinema-blue to-cinema-purple rounded-lg flex items-center justify-center shadow-lg shadow-cinema-blue/25">
                  <Film className="w-6 h-6 text-white" />
                </div>
                <h3 className="text-xl font-bold bg-gradient-to-r from-cinema-blue to-cinema-purple bg-clip-text text-transparent">
                  MusingaFilm
                </h3>
              </motion.div>
              <p className="text-gray-400 text-sm leading-relaxed">
                Your premium destination for the latest movies and entertainment. Stream anywhere, anytime.
              </p>
              <div className="flex space-x-3">
                <div className="w-10 h-10 bg-cinema-blue/20 backdrop-blur-sm rounded-lg flex items-center justify-center text-cinema-blue border border-cinema-blue/30">
                  <Facebook className="w-5 h-5" />
                </div>
                <div className="w-10 h-10 bg-cinema-blue/20 backdrop-blur-sm rounded-lg flex items-center justify-center text-cinema-blue border border-cinema-blue/30">
                  <Twitter className="w-5 h-5" />
                </div>
                <div className="w-10 h-10 bg-cinema-blue/20 backdrop-blur-sm rounded-lg flex items-center justify-center text-cinema-blue border border-cinema-blue/30">
                  <Instagram className="w-5 h-5" />
                </div>
                <div className="w-10 h-10 bg-cinema-blue/20 backdrop-blur-sm rounded-lg flex items-center justify-center text-cinema-blue border border-cinema-blue/30">
                  <Youtube className="w-5 h-5" />
                </div>
              </div>
            </div>

            {/* Browse Section */}
            <div>
              <h4 className="font-semibold text-white mb-4 flex items-center">
                <Popcorn className="w-4 h-4 mr-2 text-cinema-blue" />
                Browse
              </h4>
              <ul className="space-y-3 text-gray-400 text-sm">
                <li><Link to="/" className="hover:text-cinema-blue transition-colors duration-200 flex items-center"><Play className="w-3 h-3 mr-2" /> Home</Link></li>
                <li><Link to="/categories" className="hover:text-cinema-blue transition-colors duration-200 flex items-center"><Tv className="w-3 h-3 mr-2" /> Categories</Link></li>
                <li><Link to="/trending" className="hover:text-cinema-blue transition-colors duration-200 flex items-center"><Film className="w-3 h-3 mr-2" /> Trending</Link></li>
                <li><Link to="/new" className="hover:text-cinema-blue transition-colors duration-200 flex items-center"><Play className="w-3 h-3 mr-2" /> New Releases</Link></li>
                              </ul>
            </div>

            {/* Support Section */}
            <div>
              <h4 className="font-semibold text-white mb-4 flex items-center">
                <Phone className="w-4 h-4 mr-2 text-cinema-blue" />
                Support
              </h4>
              <ul className="space-y-3 text-gray-400 text-sm">
                <li><a href="/help" className="hover:text-cinema-blue transition-colors duration-200">Help Center</a></li>
                <li><Link to="/contact" className="hover:text-cinema-blue transition-colors duration-200">Contact Us</Link></li>
                <li><a href="/faq" className="hover:text-cinema-blue transition-colors duration-200">FAQ</a></li>
                <li><a href="/account" className="hover:text-cinema-blue transition-colors duration-200">Account Settings</a></li>
                <li><a href="/devices" className="hover:text-cinema-blue transition-colors duration-200">Supported Devices</a></li>
              </ul>
            </div>

            {/* Legal & Company */}
            <div>
              <h4 className="font-semibold text-white mb-4 flex items-center">
                <Mail className="w-4 h-4 mr-2 text-cinema-blue" />
                Company
              </h4>
              <ul className="space-y-3 text-gray-400 text-sm">
                <li><Link to="/about" className="hover:text-cinema-blue transition-colors duration-200">About Us</Link></li>
                <li><a href="/careers" className="hover:text-cinema-blue transition-colors duration-200">Careers</a></li>
                <li><a href="/press" className="hover:text-cinema-blue transition-colors duration-200">Press</a></li>
                <li><Link to="/privacy" className="hover:text-cinema-blue transition-colors duration-200">Privacy Policy</Link></li>
                <li><Link to="/terms" className="hover:text-cinema-blue transition-colors duration-200">Terms of Service</Link></li>
              </ul>
            </div>
          </div>

          {/* Newsletter Section */}
          <motion.div 
            className="relative border-t border-cinema-blue/20 pt-8 mb-8"
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            transition={{ duration: 0.5 }}
          >
            <div className="max-w-2xl mx-auto text-center">
              <h4 className="text-lg font-semibold text-white mb-3">Stay Updated</h4>
              <p className="text-gray-400 text-sm mb-6">Get the latest movies and exclusive offers delivered to your inbox</p>
              
              <form onSubmit={handleSubscribe} className="flex flex-col sm:flex-row gap-3 max-w-md mx-auto">
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email"
                  className="bg-cinema-darker/50 backdrop-blur-sm border-cinema-blue/30 text-white placeholder-gray-400 focus:border-cinema-blue focus:ring-cinema-blue/20"
                  disabled={isSubscribing}
                />
                <Button 
                  type="submit"
                  disabled={isSubscribing || !email}
                  className="bg-cinema-blue hover:bg-cinema-blue/90 text-white px-6 shadow-lg shadow-cinema-blue/25 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubscribing ? (
                    <div className="flex items-center">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                      Subscribing...
                    </div>
                  ) : (
                    "Subscribe"
                  )}
                </Button>
              </form>

              {/* Status Messages */}
              <motion.div
                className="mt-4 min-h-[24px]"
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: subscribeStatus !== "idle" ? 1 : 0, y: subscribeStatus !== "idle" ? 0 : -10 }}
                transition={{ duration: 0.3 }}
              >
                {subscribeStatus === "success" && (
                  <div className="flex items-center justify-center text-green-400 text-sm">
                    <div className="w-2 h-2 bg-green-400 rounded-full mr-2"></div>
                    Successfully subscribed! Check your email.
                  </div>
                )}
                {subscribeStatus === "error" && (
                  <div className="flex items-center justify-center text-red-400 text-sm">
                    <div className="w-2 h-2 bg-red-400 rounded-full mr-2"></div>
                    Please enter a valid email address.
                  </div>
                )}
              </motion.div>
            </div>
          </motion.div>

          {/* Bottom Bar */}
          <div className="border-t border-cinema-blue/20 pt-8">
            <div className="flex flex-col md:flex-row justify-between items-center space-y-4 md:space-y-0">
              <p className="text-gray-400 text-sm">
                &copy; 2024 MusingaFilm. All rights reserved. developed by musinga
              </p>
              <div className="flex items-center space-x-4 text-gray-400 text-sm">
                <span className="flex items-center">
                  <MapPin className="w-3 h-3 mr-1" />
                  Rwanda
                </span>
                <span>•</span>
                <span>Available worldwide</span>
              </div>
            </div>
          </div>
        </div>
      </footer>

      {/* Custom animations */}
      <style>{`
        @keyframes float {
          0%, 100% { transform: translateY(0px); }
          50% { transform: translateY(-10px); }
        }
      `}</style>

      {/* WhatsApp Floating Button */}
      <a
        href="https://wa.me/250795755433?text=Hello%20MusingaFilm!%20I%20need%20help."
        target="_blank"
        rel="noopener noreferrer"
        className="fixed bottom-6 right-6 z-50 bg-green-500 hover:bg-green-600 text-white p-4 rounded-full shadow-lg transition-all duration-200 hover:scale-110 flex items-center justify-center"
        style={{
          animation: 'float 3s ease-in-out infinite, pulse 2s ease-in-out infinite',
        }}
        aria-label="Chat on WhatsApp"
      >
        <svg
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="currentColor"
          xmlns="http://www.w3.org/2000/svg"
        >
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.149-.67.149-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.611-.916-2.206-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.095 3.2 5.076 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414-.074-.123-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z" />
        </svg>
      </a>
    </div>
  );
};

export default Home;
