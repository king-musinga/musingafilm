import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import Home from "./pages/Home";
import Movies from "./pages/Movies";
import Categories from "./pages/Categories";
import MovieDetails from "./pages/MovieDetails";
import WatchMovie from "./pages/WatchMovie";
import About from "./pages/About";
import Contact from "./pages/Contact";
import Privacy from "./pages/Privacy";
import Terms from "./pages/Terms";
import NotFound from "./pages/NotFound";
import { ThemeProvider } from "@/contexts/ThemeContext";
import { LanguageProvider } from "@/contexts/LanguageContext";
import RainfallEffect from "@/components/RainfallEffect";
import AppBootLoader from "@/components/AppBootLoader";
import { usePublicSettings } from "@/hooks/usePublicSettings";
import AdProviderScript from "@/components/ads/AdProviderScript";
import { useInterstitialAds } from "@/hooks/useInterstitialAds";
import InterstitialAdModal from "@/components/ads/InterstitialAdModal";

const queryClient = new QueryClient();

const InterstitialAdsRoot = () => {
  const interstitial = useInterstitialAds();

  return (
    <InterstitialAdModal
      open={interstitial.open}
      onClose={interstitial.close}
      provider={interstitial.provider}
      bannerUrl={interstitial.bannerUrl}
      bannerHref={interstitial.bannerHref}
      adsenseSlot={import.meta.env.VITE_ADSENSE_INTERSTITIAL_SLOT || null}
    />
  );
};

const AppContent = () => {
  const { data: publicSettings } = usePublicSettings();

  return (
    <>
      <AdProviderScript provider={publicSettings?.adProvider} />
      <Toaster />
      <Sonner />
      <RainfallEffect />
      <BrowserRouter>
        <InterstitialAdsRoot />
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/movies" element={<Movies />} />
          <Route path="/categories" element={<Categories />} />
          <Route path="/movie/:id" element={<MovieDetails />} />
          <Route path="/watch/:id" element={<WatchMovie />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/terms" element={<Terms />} />
          {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </BrowserRouter>
    </>
  );
};

const App = () => (
  <LanguageProvider>
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <AppBootLoader>
            <AppContent />
          </AppBootLoader>
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  </LanguageProvider>
);

export default App;
