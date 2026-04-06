import { createContext, useContext, useState, useEffect, ReactNode } from "react";

type Language = "en" | "fr" | "rw";

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (context === undefined) {
    throw new Error("useLanguage must be used within a LanguageProvider");
  }
  return context;
};

interface LanguageProviderProps {
  children: ReactNode;
}

// Translation data
const translations = {
  en: {
    // Navigation
    home: "Home",
    movies: "Movies",
    categories: "Categories",
    search: "Search movies...",
    // Movie details
    watchNow: "Watch Now",
    addToWatchlist: "Add to Watchlist",
    trailer: "Trailer",
    moreInfo: "More Info",
    description: "Description",
    director: "Director",
    cast: "Cast",
    duration: "Duration",
    year: "Year",
    rating: "Rating",
    genre: "Genre",
    // Watch page
    back: "Back",
    videoPlayer: "Video Player",
    noVideoAvailable: "No video available",
    // Sections
    trendingNow: "Trending Now",
    latestReleases: "Latest Releases",
    continueWatching: "Continue Watching",
    upNext: "Up Next",
    // Common
    loading: "Loading...",
    error: "Error",
    movieNotFound: "Movie not found",
    // Theme
    switchToLight: "Switch to light mode",
    switchToDark: "Switch to dark mode",
    // Language
    selectLanguage: "Select Language",
    english: "English",
    french: "French",
    kinyarwanda: "Kinyarwanda",
  },
  fr: {
    // Navigation
    home: "Accueil",
    movies: "Films",
    categories: "Catégories",
    search: "Rechercher des films...",
    // Movie details
    watchNow: "Regarder Maintenant",
    addToWatchlist: "Ajouter à la Liste",
    trailer: "Bande-annonce",
    moreInfo: "Plus d'Infos",
    description: "Description",
    director: "Réalisateur",
    cast: "Distribution",
    duration: "Durée",
    year: "Année",
    rating: "Note",
    genre: "Genre",
    // Watch page
    back: "Retour",
    videoPlayer: "Lecteur Vidéo",
    noVideoAvailable: "Aucune vidéo disponible",
    // Sections
    trendingNow: "Tendances Actuelles",
    latestReleases: "Dernières Sorties",
    continueWatching: "Continuer à Regarder",
    upNext: "Prochainement",
    // Common
    loading: "Chargement...",
    error: "Erreur",
    movieNotFound: "Film non trouvé",
    // Theme
    switchToLight: "Passer en mode clair",
    switchToDark: "Passer en mode sombre",
    // Language
    selectLanguage: "Sélectionner la Langue",
    english: "Anglais",
    french: "Français",
    kinyarwanda: "Kinyarwanda",
  },
  rw: {
    // Navigation
    home: "Ahabanza",
    movies: "Filime",
    categories: "Amavuka",
    search: "Shakisha filime...",
    // Movie details
    watchNow: "Kureba Nonaha",
    addToWatchlist: "Kongera kuri Marango",
    trailer: "Trayila",
    moreInfo: "Amakuru Y'inyongera",
    description: "Ubusobanuro",
    director: "Uwayobora",
    cast: "Abakinnyi",
    duration: "Igihe",
    year: "Umwaka",
    rating: "Ukuri",
    genre: "Ubwoko",
    // Watch page
    back: "Subira inyuma",
    videoPlayer: "Kureba Video",
    noVideoAvailable: "Nta video iboneka",
    // Sections
    trendingNow: "Zihariye Nonaha",
    latestReleases: "Zasohotse Vuba",
    continueWatching: "Komeza Kureba",
    upNext: "Izakurikira",
    // Common
    loading: "Ibirimo...",
    error: "Ikosa",
    movieNotFound: "Filime ntibonetse",
    // Theme
    switchToLight: "Hindura imiterere y'umucyi",
    switchToDark: "Hindura imiterere y'ijimyi",
    // Language
    selectLanguage: "Hitamo Ururimi",
    english: "Icyongereza",
    french: "Igifaransa",
    kinyarwanda: "Ikinyarwanda",
  },
};

export const LanguageProvider = ({ children }: LanguageProviderProps) => {
  const [language, setLanguage] = useState<Language>("en");

  useEffect(() => {
    // Load saved language from localStorage
    const savedLanguage = localStorage.getItem("language") as Language;
    if (savedLanguage && ["en", "fr", "rw"].includes(savedLanguage)) {
      setLanguage(savedLanguage);
    } else {
      // Check browser language
      const browserLang = navigator.language.split("-")[0];
      if (browserLang === "fr") {
        setLanguage("fr");
      } else if (browserLang === "rw") {
        setLanguage("rw");
      } else {
        setLanguage("en");
      }
    }
  }, []);

  useEffect(() => {
    // Save language preference
    localStorage.setItem("language", language);
  }, [language]);

  const t = (key: string): string => {
    return translations[language][key as keyof typeof translations.en] || key;
  };

  return (
    <LanguageContext.Provider
      value={{
        language,
        setLanguage,
        t,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
};
