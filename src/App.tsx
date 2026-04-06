import { useEffect, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useIsFetching } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AnimatePresence } from "framer-motion";
import Home from "@/pages/Home";
import Movies from "@/pages/Movies";
import MovieDetails from "@/pages/MovieDetails";
import WatchMovie from "@/pages/WatchMovie";
import Categories from "@/pages/Categories";
import Contact from "@/pages/Contact";
import Login from "@/pages/Login";
import NotFound from "@/pages/NotFound";
import CinematicSplash from "./components/CinematicSplash";

const queryClient = new QueryClient();

const AppRoutes = () => {
  const location = useLocation();
  const [showSplash, setShowSplash] = useState(() => location.pathname === "/");
  const [splashStartMs, setSplashStartMs] = useState<number>(() => Date.now());
  const isFetching = useIsFetching();

  useEffect(() => {
    const isWatch = location.pathname.toLowerCase().startsWith("/watch");
    if (isWatch) {
      setShowSplash(false);
      return;
    }

    const isHome = location.pathname === "/";
    if (isHome) {
      setSplashStartMs(Date.now());
      setShowSplash(true);
    } else {
      setShowSplash(false);
    }
  }, [location.pathname]);

  useEffect(() => {
    const isWatch = location.pathname.toLowerCase().startsWith("/watch");
    if (isWatch) return;

    const isHome = location.pathname === "/";
    if (!isHome) return;

    if (isFetching > 0) {
      setShowSplash(true);
      return;
    }

    const minMs = 7000;
    const elapsed = Date.now() - splashStartMs;
    const delay = Math.max(0, minMs - elapsed);
    const t = window.setTimeout(() => setShowSplash(false), delay);
    return () => window.clearTimeout(t);
  }, [isFetching, location.pathname, splashStartMs]);

  return (
    <>
      <AnimatePresence mode="wait">
        {showSplash && <CinematicSplash key="app-splash" title="MusingaFilms" />}
      </AnimatePresence>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/movies" element={<Movies />} />
        <Route path="/movies/" element={<Movies />} />
        <Route path="/Movies" element={<Movies />} />
        <Route path="/Movies/" element={<Movies />} />
        <Route path="/my-list" element={<Navigate to="/movies?mylist=1" replace />} />
        <Route path="/my-list/" element={<Navigate to="/movies?mylist=1" replace />} />
        <Route path="/My-List" element={<Navigate to="/movies?mylist=1" replace />} />
        <Route path="/My-List/" element={<Navigate to="/movies?mylist=1" replace />} />
        <Route path="/movie/:id" element={<MovieDetails />} />
        <Route path="/watch/:id" element={<WatchMovie />} />
        <Route path="/categories" element={<Categories />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/login" element={<Login />} />
        <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
        <Route path="/admin/dashboard" element={<NotFound />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </>
  );
};

const App = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </QueryClientProvider>
  );
};

export default App;


