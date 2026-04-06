import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Search, Menu, X, Sun, Moon, Globe, Bell } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "./ui/dropdown-menu";
import Notifications from "./Notifications";
import { API_BASE } from "@/config/api";

// Header component with notifications
const Header = () => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [activeSuggestion, setActiveSuggestion] = useState(-1);
  const searchWrapRef = useRef<HTMLDivElement | null>(null);
  const mobileSearchWrapRef = useRef<HTMLDivElement | null>(null);
  const [themeAuto, setThemeAuto] = useState<boolean>(() => {
    const saved = localStorage.getItem("theme");
    return !(saved === "dark" || saved === "light");
  });
  const [theme, setTheme] = useState<string>(() => {
    const saved = localStorage.getItem("theme");
    if (saved === "dark" || saved === "light") return saved;
    const h = new Date().getHours();
    return h >= 6 && h < 18 ? "light" : "dark";
  });
  const [lang, setLang] = useState<string>(() => localStorage.getItem("lang") || "en");
  const [showNotifications, setShowNotifications] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  if (location.pathname.toLowerCase().startsWith("/watch")) {
    return null;
  }

  const navigateToSearch = (raw: string) => {
    const q = raw.trim();
    const isMoviesPage = location.pathname.toLowerCase().startsWith("/movies");
    if (isMoviesPage) {
      navigate(q ? `/movies?q=${encodeURIComponent(q)}` : "/movies");
      return;
    }
    navigate(q ? `/?q=${encodeURIComponent(q)}` : "/");
  };

  // Fetch notifications
  const { data: notificationsData = [] } = useQuery({
    queryKey: ["notifications"],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/notifications`);
      if (!res.ok) throw new Error("Failed to load notifications");
      return res.json();
    },
    });

  const { data: suggestions = [], isLoading: isMoviesLoading } = useQuery({
    queryKey: ["movie-suggest", debouncedSearch],
    queryFn: async () => {
      const q = debouncedSearch.trim();
      if (!q) return [];
      const res = await fetch(`${API_BASE}/movies/suggest?q=${encodeURIComponent(q)}`);
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data) ? data : [];
    },
    enabled: (isSearchOpen || isMobileMenuOpen) && debouncedSearch.trim().length > 0,
    staleTime: 10_000,
  });

  const unreadCount = (Array.isArray(notificationsData) ? notificationsData : notificationsData.notifications || [])
    ?.filter((n: any) => !n?.is_read).length || 0;

  const L = (en: string, rw: string) => (lang === "rw" ? rw : en);

  // Handle scroll effect safely
  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 50);
    onScroll();
    window.addEventListener("scroll", onScroll);
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Apply theme to document root
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove("dark", "light");
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.add("light");
    }
    root.classList.toggle("theme-auto", themeAuto);
    if (themeAuto) {
      try { localStorage.removeItem("theme"); } catch {}
    } else {
      localStorage.setItem("theme", theme);
    }
    try {
      window.dispatchEvent(new CustomEvent("theme:changed", { detail: { theme } }));
    } catch {}
  }, [theme, themeAuto]);

  useEffect(() => {
    const root = document.documentElement;
    const apply = () => {
      const h = new Date().getHours();
      const day = h >= 6 && h < 18;
      root.classList.remove("daytime-day", "daytime-night");
      if (themeAuto) {
        root.classList.add(day ? "daytime-day" : "daytime-night");
        const nextTheme = day ? "light" : "dark";
        setTheme((cur) => (cur === nextTheme ? cur : nextTheme));
      }
    };
    apply();
    const id = window.setInterval(apply, 5 * 60 * 1000);
    return () => {
      window.clearInterval(id);
      root.classList.remove("daytime-day", "daytime-night");
    };
  }, [themeAuto]);

  // Persist language
  useEffect(() => {
    localStorage.setItem("lang", lang);
  }, [lang]);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedSearch(searchTerm.trim());
      setActiveSuggestion(-1);
    }, 160);
    return () => window.clearTimeout(t);
  }, [searchTerm]);

  const normalizedSuggestions = useMemo(() => {
    return Array.isArray(suggestions) ? suggestions : [];
  }, [suggestions]);

  const goToMovie = (movie: any) => {
    if (!movie?.id) return;
    navigate(`/movie/${encodeURIComponent(String(movie.id))}`);
    setIsSearchOpen(false);
    setIsMobileMenuOpen(false);
  };

  useEffect(() => {
    const onDocDown = (e: MouseEvent) => {
      const el1 = searchWrapRef.current;
      const el2 = mobileSearchWrapRef.current;
      const targetInside1 = el1 && e.target instanceof Node && el1.contains(e.target);
      const targetInside2 = el2 && e.target instanceof Node && el2.contains(e.target);
      if (!targetInside1 && !targetInside2) setActiveSuggestion(-1);
    };
    document.addEventListener("mousedown", onDocDown);
    return () => document.removeEventListener("mousedown", onDocDown);
  }, []);

  // Basic network speed detection
  useEffect(() => {
    try {
      const nav: any = navigator as any;
      const down = nav?.connection?.downlink as number | undefined;
      let tier: string = "unknown";
      if (typeof down === "number") {
        if (down < 1.5) tier = "low"; // <1.5 Mbps
        else if (down < 5) tier = "medium"; // 1.5-5 Mbps
        else tier = "high"; // >5 Mbps
      }
      localStorage.setItem("netTier", tier);
    } catch (error) {
      console.error("Failed to check network tier:", error);
    }
  }, []);

  const navLinks = [
    { name: L("Home", "Ahabanza"), path: "/" },
    { name: L("Movies", "Filime"), path: "/movies" },
    { name: L("Categories", "Ibyiciro"), path: "/categories" },
    { name: L("My List", "Urutonde rwanjye"), path: "/my-list" },
  ];

  const isActive = (path: string) => location.pathname === path;

  return (
    <header
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 safe-area-top safe-area-left safe-area-right ${
        isScrolled ? "bg-cinema-black/95 backdrop-blur-md shadow-lg" : "bg-gradient-to-b from-black/80 to-transparent"
      }`}
    >
      <div className="container mx-auto px-2 sm:px-3 md:px-4 py-2 sm:py-3 md:py-4">
        <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 dark:bg-white/5 backdrop-blur-xl px-2 sm:px-3 md:px-5 py-2 sm:py-3 shadow-[0_8px_30px_rgba(0,0,0,0.12)]">
          {/* Logo */}
          <Link to="/" className="flex items-center space-x-1.5 sm:space-x-2">
            <img 
              src="/favicon.svg" 
              alt="MusingaFilm Logo" 
              className="w-6 h-6 sm:w-7 sm:h-7 md:w-8 md:h-8"
            />
            <motion.div
              whileHover={{ scale: 1.05 }}
              className="text-lg sm:text-xl md:text-2xl lg:text-3xl font-bold bg-gradient-to-r from-cinema-blue to-cinema-purple bg-clip-text text-transparent"
            >
              MusingaFilm
            </motion.div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center space-x-8">
            {navLinks.map((link) => (
              <Link
                key={link.path}
                to={link.path}
                className={`relative text-sm font-medium px-3 py-1 rounded-lg transition-colors border ${
                  isActive(link.path)
                    ? "text-cinema-blue border-cinema-blue/40 shadow-[0_0_14px_rgba(56,189,248,0.35)]"
                    : "text-foreground border-white/10 hover:border-cinema-blue/30 hover:shadow-[0_0_10px_rgba(56,189,248,0.25)]"
                } bg-white/5 backdrop-blur-xl`}
              >
                {link.name}
                {isActive(link.path) && (
                  <motion.div
                    layoutId="activeNav"
                    className="absolute -bottom-1 left-0 right-0 h-0.5 bg-cinema-blue"
                  />
                )}
              </Link>
            ))}
          </nav>

          {/* Right Actions */}
          <div className="flex items-center space-x-2 sm:space-x-3 md:space-x-4">
            {/* Notifications */}
            <Button
              variant="ghost"
              size="icon"
              aria-label="Notifications"
              onClick={() => setShowNotifications(true)}
              className="inline-flex h-8 w-8 sm:h-9 sm:w-9 md:h-10 md:w-10 relative"
            >
              <Bell className="h-4 w-4 sm:h-4.5 sm:w-4.5 md:h-5 md:w-5" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full h-4 w-4 sm:h-5 sm:w-5 md:h-5 md:w-5 flex items-center justify-center">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </Button>

            {/* Theme toggle */}
            <Button
              variant="ghost"
              size="icon"
              aria-label="Toggle theme"
              onClick={() => {
                setThemeAuto((auto) => {
                  if (auto) {
                    setTheme("dark");
                    return false;
                  }
                  if (theme === "dark") {
                    setTheme("light");
                    return false;
                  }
                  return true;
                });
              }}
              className="inline-flex h-8 w-8 sm:h-9 sm:w-9 md:h-10 md:w-10"
            >
              {theme === "dark" ? <Sun className="h-4 w-4 sm:h-4.5 sm:w-4.5 md:h-5 md:w-5" /> : <Moon className="h-4 w-4 sm:h-4.5 sm:w-4.5 md:h-5 md:w-5" />}
            </Button>

            {/* Language switcher */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label="Language" className="h-8 w-8 sm:h-9 sm:w-9 md:h-10 md:w-10">
                  <Globe className="h-4 w-4 sm:h-4.5 sm:w-4.5 md:h-5 md:w-5" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-32 sm:w-36">
                <DropdownMenuItem onClick={() => setLang("en")} className={lang === "en" ? "bg-accent" : ""}>English</DropdownMenuItem>
                <DropdownMenuItem onClick={() => setLang("rw")} className={lang === "rw" ? "bg-accent" : ""}>Kinyarwanda</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            {/* Search */}
            <div className="hidden md:block">
              <AnimatePresence>
                {isSearchOpen ? (
                  <motion.div
                    initial={{ width: 0, opacity: 0 }}
                    animate={{ width: "280px", opacity: 1 }}
                    exit={{ width: 0, opacity: 0 }}
                    className="relative flex items-center"
                    ref={searchWrapRef}
                  >
                    <Input
                      type="text"
                      placeholder={lang === "rw" ? "Shakisha filime..." : "Search movies..."}
                      className="rounded-xl bg-white/10 dark:bg-white/5 border border-white/20 focus:border-cinema-blue/60 backdrop-blur-xl pr-20 placeholder:text-white/60"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "ArrowDown") {
                          e.preventDefault();
                          if (!normalizedSuggestions.length) return;
                          setActiveSuggestion((i) => Math.min(i + 1, normalizedSuggestions.length - 1));
                          return;
                        }
                        if (e.key === "ArrowUp") {
                          e.preventDefault();
                          if (!normalizedSuggestions.length) return;
                          setActiveSuggestion((i) => Math.max(i - 1, -1));
                          return;
                        }
                        if (e.key === "Enter") {
                          if (activeSuggestion >= 0 && activeSuggestion < normalizedSuggestions.length) {
                            goToMovie(normalizedSuggestions[activeSuggestion]);
                            return;
                          }
                          navigateToSearch(searchTerm);
                          setIsSearchOpen(false);
                        }
                        if (e.key === "Escape") {
                          setIsSearchOpen(false);
                        }
                      }}
                      autoFocus
                    />
                    {isSearchOpen && debouncedSearch.length > 0 && (
                      <div className="absolute left-0 right-0 top-[44px] z-50 rounded-xl border border-white/10 bg-cinema-black/95 backdrop-blur-xl shadow-[0_20px_80px_rgba(0,0,0,0.55)] overflow-hidden">
                        <div className="py-1">
                          {isMoviesLoading ? (
                            <div className="px-3 py-2 text-sm text-white/70">
                              {lang === "rw" ? "Birimo gushakisha..." : "Searching..."}
                            </div>
                          ) : normalizedSuggestions.length === 0 ? (
                            <div className="px-3 py-2 text-sm text-white/70">
                              {lang === "rw" ? "Nta bisubizo bibonetse" : "No results found"}
                            </div>
                          ) : (
                            normalizedSuggestions.map((m: any, idx: number) => (
                              <button
                                key={String(m?.id ?? idx)}
                                type="button"
                                onMouseEnter={() => setActiveSuggestion(idx)}
                                onClick={() => goToMovie(m)}
                                className={`w-full text-left px-3 py-2 text-sm transition-colors ${
                                  idx === activeSuggestion
                                    ? "bg-white/10 text-white"
                                    : "text-white/90 hover:bg-white/5"
                                }`}
                              >
                                <div className="flex items-center justify-between gap-3">
                                  <div className="truncate">{String(m?.title ?? "")}</div>
                                  {m?.year && <div className="text-xs text-white/55">{String(m.year)}</div>}
                                </div>
                              </button>
                            ))
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              navigateToSearch(searchTerm);
                              setIsSearchOpen(false);
                            }}
                            className="w-full text-left px-3 py-2 text-sm text-cinema-blue hover:bg-white/5"
                          >
                            {lang === "rw" ? "Reba ibisubizo byose" : "See all results"}
                          </button>
                        </div>
                      </div>
                    )}
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => {
                        navigateToSearch(searchTerm);
                        setIsSearchOpen(false);
                      }}
                      className="ml-2"
                      aria-label="Search"
                    >
                      <Search className="h-5 w-5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => setIsSearchOpen(false)}
                      className="ml-1"
                      aria-label="Close search"
                    >
                      <X className="h-5 w-5" />
                    </Button>
                  </motion.div>
                ) : (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setIsSearchOpen(true)}
                    aria-label="Open search"
                  >
                    <Search className="h-5 w-5" />
                  </Button>
                )}
              </AnimatePresence>
            </div>

            
            {/* Mobile Menu Toggle */}
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden h-8 w-8 sm:h-9 sm:w-9"
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              aria-label="Toggle mobile menu"
            >
              {isMobileMenuOpen ? <X className="h-5 w-5 sm:h-5.5 sm:w-5.5" /> : <Menu className="h-5 w-5 sm:h-5.5 sm:w-5.5" />}
            </Button>
          </div>
        </div>

        {/* Mobile Menu */}

        <AnimatePresence>
          {isMobileMenuOpen && (
            <motion.nav
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="md:hidden mt-3 sm:mt-4 pt-3 sm:pt-4 border-t border-border"
            >
              <div className="flex flex-col space-y-1 sm:space-y-2 md:space-y-3">
                {navLinks.map((link) => (
                  <Link
                    key={link.path}
                    to={link.path}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className={`text-base sm:text-sm font-medium transition-colors hover:text-cinema-blue py-3 sm:py-3.5 px-3 sm:px-4 rounded-lg hover:bg-white/5 ${
                      isActive(link.path) ? "text-cinema-blue bg-white/10" : "text-foreground"
                    }`}
                  >
                    {link.name}
                  </Link>
                ))}
                <div className="pt-2 sm:pt-3 px-3 sm:px-4">
                  <div className="relative" ref={mobileSearchWrapRef}>
                    <Input
                      type="text"
                      placeholder={lang === "rw" ? "Shakisha filime..." : "Search movies..."}
                      className="bg-cinema-dark/50 border-border h-10 sm:h-11 md:h-12 text-base"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "ArrowDown") {
                          e.preventDefault();
                          if (!normalizedSuggestions.length) return;
                          setActiveSuggestion((i) => Math.min(i + 1, normalizedSuggestions.length - 1));
                          return;
                        }
                        if (e.key === "ArrowUp") {
                          e.preventDefault();
                          if (!normalizedSuggestions.length) return;
                          setActiveSuggestion((i) => Math.max(i - 1, -1));
                          return;
                        }
                        if (e.key === "Enter") {
                          if (activeSuggestion >= 0 && activeSuggestion < normalizedSuggestions.length) {
                            goToMovie(normalizedSuggestions[activeSuggestion]);
                            return;
                          }
                          const q = searchTerm.trim();
                          navigate(q ? `/movies?q=${encodeURIComponent(q)}` : "/movies");
                          setIsMobileMenuOpen(false);
                        }
                      }}
                    />
                    {debouncedSearch.length > 0 && (
                      <div className="absolute left-0 right-0 top-[46px] z-50 rounded-xl border border-white/10 bg-cinema-black/95 backdrop-blur-xl shadow-[0_20px_80px_rgba(0,0,0,0.55)] overflow-hidden">
                        <div className="py-1">
                          {isMoviesLoading ? (
                            <div className="px-3 py-2 text-sm text-white/70">
                              {lang === "rw" ? "Birimo gushakisha..." : "Searching..."}
                            </div>
                          ) : suggestions.length === 0 ? (
                            <div className="px-3 py-2 text-sm text-white/70">
                              {lang === "rw" ? "Nta bisubizo bibonetse" : "No results found"}
                            </div>
                          ) : (
                            suggestions.map((m: any, idx: number) => (
                              <button
                                key={String(m?.id ?? idx)}
                                type="button"
                                onMouseEnter={() => setActiveSuggestion(idx)}
                                onClick={() => goToMovie(m)}
                                className={`w-full text-left px-3 py-2 text-sm transition-colors ${
                                  idx === activeSuggestion
                                    ? "bg-white/10 text-white"
                                    : "text-white/90 hover:bg-white/5"
                                }`}
                              >
                                <div className="flex items-center justify-between gap-3">
                                  <div className="truncate">{String(m?.title ?? "")}</div>
                                  {m?.year && <div className="text-xs text-white/55">{String(m.year)}</div>}
                                </div>
                              </button>
                            ))
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              const q = searchTerm.trim();
                              navigate(q ? `/movies?q=${encodeURIComponent(q)}` : "/movies");
                              setIsMobileMenuOpen(false);
                            }}
                            className="w-full text-left px-3 py-2 text-sm text-cinema-blue hover:bg-white/5"
                          >
                            {lang === "rw" ? "Reba ibisubizo byose" : "See all results"}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </motion.nav>
          )}
        </AnimatePresence>
      </div>

      {/* Notifications Modal */}
      <Notifications isOpen={showNotifications} onClose={() => setShowNotifications(false)} />
    </header>
  );
};

export default Header;
