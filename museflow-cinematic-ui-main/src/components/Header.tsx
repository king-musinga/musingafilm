import { useState, useEffect } from "react";
import { Link, useLocation } from "react-router-dom";
import { Search, User, Menu, X, Globe, Film, PlayCircle, Home, Grid3x3, Heart } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import NotificationDropdown from "./NotificationDropdown";
import SearchDropdown from "./SearchDropdown";
import { useLanguage } from "@/contexts/LanguageContext";

const Header = () => {
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isLangMenuOpen, setIsLangMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const location = useLocation();
  const { language, setLanguage, t } = useLanguage();

  // Handle scroll effect
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50);
    };
    
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const navLinks = [
    { name: t("home"), path: "/", icon: Home },
    { name: t("movies"), path: "/movies", icon: Film },
    { name: t("categories"), path: "/categories", icon: Grid3x3 },
  ];

  const isActive = (path: string) => location.pathname === path;

  return (
    <>
      {/* Main Header */}
      <header
        className={`sticky top-0 z-50 transition-all duration-500 ${
          isScrolled 
            ? "bg-cinema-black/95 backdrop-blur-xl shadow-2xl border-b border-cinema-blue/20" 
            : "bg-gradient-to-b from-cinema-black/90 to-transparent"
        }`}
      >
        <div className="container mx-auto px-4">
          <div className="flex items-center justify-between h-16">
            {/* Logo */}
            <Link to="/" className="flex items-center space-x-3 group">
              <motion.div
                whileHover={{ scale: 1.05, rotate: 5 }}
                whileTap={{ scale: 0.95 }}
                className="w-10 h-10 bg-gradient-to-br from-cinema-blue to-cinema-purple rounded-lg flex items-center justify-center shadow-lg group-hover:shadow-cinema-blue/50 transition-shadow"
              >
                <Film className="w-6 h-6 text-white" />
              </motion.div>
              <motion.div
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                className="text-xl md:text-2xl font-bold bg-gradient-to-r from-cinema-blue via-cinema-purple to-cinema-pink bg-clip-text text-transparent"
              >
                MusingaFilm
              </motion.div>
            </Link>

            {/* Desktop Navigation */}
            <nav className="hidden lg:flex items-center space-x-1">
              {navLinks.map((link, index) => (
                <motion.div
                  key={link.path}
                  initial={{ opacity: 0, y: -20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: index * 0.1 }}
                >
                  <Link
                    to={link.path}
                    className={`relative px-4 py-2 rounded-lg flex items-center space-x-2 transition-all duration-300 ${
                      isActive(link.path) 
                        ? "bg-gradient-to-r from-cinema-blue/20 to-cinema-purple/20 text-cinema-blue" 
                        : "text-gray-300 hover:text-white hover:bg-white/10"
                    }`}
                  >
                    <link.icon className="w-4 h-4" />
                    <span className="font-medium">{link.name}</span>
                    {isActive(link.path) && (
                      <motion.div
                        layoutId="activeNav"
                        className="absolute inset-0 bg-gradient-to-r from-cinema-blue/20 to-cinema-purple/20 rounded-lg -z-10"
                      />
                    )}
                  </Link>
                </motion.div>
              ))}
            </nav>

            {/* Right Actions */}
            <div className="flex items-center space-x-2">
              {/* Search */}
              <div className="hidden md:block">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setIsSearchOpen(true)}
                  className="text-gray-300 hover:text-white hover:bg-cinema-blue/20 rounded-full"
                >
                  <Search className="w-5 h-5" />
                </Button>
              </div>

              {/* Notifications */}
              <NotificationDropdown />

              {/* Mobile Menu Toggle */}
              <div className="hidden md:block">
              </div>

              {/* Language Selector */}
              <div className="relative">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setIsLangMenuOpen(!isLangMenuOpen)}
                  className="text-gray-300 hover:text-white hover:bg-cinema-blue/20 rounded-full"
                  title={t("selectLanguage")}
                >
                  <Globe className="w-5 h-5" />
                </Button>
                
                <AnimatePresence>
                  {isLangMenuOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -10, scale: 0.95 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -10, scale: 0.95 }}
                      transition={{ duration: 0.2 }}
                      className="absolute right-0 top-12 bg-cinema-dark/95 backdrop-blur-xl border border-cinema-blue/20 rounded-xl shadow-2xl overflow-hidden z-50 min-w-[150px]"
                    >
                      <div className="py-2">
                        {[
                          { code: "en" as const, name: "English" },
                          { code: "fr" as const, name: "Français" },
                          { code: "rw" as const, name: "Kinyarwanda" }
                        ].map((lang) => (
                          <Button
                            key={lang.code}
                            variant="ghost"
                            size="sm"
                            className={`w-full justify-start px-4 py-2 text-left rounded-lg transition-colors ${
                              language === lang.code 
                                ? "bg-gradient-to-r from-cinema-blue/20 to-cinema-purple/20 text-cinema-blue" 
                                : "text-gray-300 hover:bg-white/10 hover:text-white"
                            }`}
                            onClick={() => {
                              setLanguage(lang.code);
                              setIsLangMenuOpen(false);
                            }}
                          >
                            {lang.name}
                          </Button>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Mobile Menu Toggle */}
              <Button
                variant="ghost"
                size="icon"
                className="lg:hidden text-gray-300 hover:text-white hover:bg-cinema-blue/20 rounded-full"
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              >
                <AnimatePresence mode="wait">
                  {isMobileMenuOpen ? (
                    <motion.div
                      key="close"
                      initial={{ rotate: -180, opacity: 0 }}
                      animate={{ rotate: 0, opacity: 1 }}
                      exit={{ rotate: 180, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                    >
                      <X className="w-6 h-6" />
                    </motion.div>
                  ) : (
                    <motion.div
                      key="menu"
                      initial={{ rotate: 180, opacity: 0 }}
                      animate={{ rotate: 0, opacity: 1 }}
                      exit={{ rotate: -180, opacity: 0 }}
                      transition={{ duration: 0.2 }}
                    >
                      <Menu className="w-6 h-6" />
                    </motion.div>
                  )}
                </AnimatePresence>
              </Button>
            </div>
          </div>
        </div>

        {/* Mobile Menu */}
        <AnimatePresence>
          {isMobileMenuOpen && (
            <motion.nav
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.3 }}
              className="lg:hidden border-t border-cinema-blue/20 bg-cinema-black/95 backdrop-blur-xl"
            >
              <div className="container mx-auto px-4 py-6 space-y-4">
                {/* Mobile Search */}
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <Input
                    type="text"
                    placeholder="Search movies..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="bg-cinema-dark/50 border-cinema-blue/30 focus:border-cinema-blue pl-10 text-white placeholder-gray-400"
                  />
                </div>

                {/* Mobile Navigation */}
                <div className="grid grid-cols-2 gap-2">
                  {navLinks.map((link, index) => (
                    <motion.div
                      key={link.path}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: index * 0.1 }}
                    >
                      <Link
                        to={link.path}
                        onClick={() => setIsMobileMenuOpen(false)}
                        className={`flex flex-col items-center justify-center p-4 rounded-lg transition-all duration-300 ${
                          isActive(link.path) 
                            ? "bg-gradient-to-br from-cinema-blue/20 to-cinema-purple/20 text-cinema-blue border border-cinema-blue/30" 
                            : "text-gray-300 hover:text-white hover:bg-white/10"
                        }`}
                      >
                        <link.icon className="w-6 h-6 mb-2" />
                        <span className="text-sm font-medium">{link.name}</span>
                      </Link>
                    </motion.div>
                  ))}
                </div>

                {/* Mobile Actions */}
                <div className="flex items-center justify-between pt-4 border-t border-cinema-blue/20">
                  <div className="flex items-center space-x-2">
                    <NotificationDropdown />
                  </div>
                </div>
              </div>
            </motion.nav>
          )}
        </AnimatePresence>
      </header>

      {/* Search Dropdown */}
      <SearchDropdown
        isOpen={isSearchOpen}
        onClose={() => {
          setIsSearchOpen(false);
          setSearchQuery("");
        }}
        query={searchQuery}
        onQueryChange={setSearchQuery}
      />
    </>
  );
};

export default Header;
