import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";

// Initialize AdSense only for non-login pages
const initializeAdSenseIfNeeded = () => {
  const currentPath = window.location.pathname;
  if (currentPath !== '/login' && currentPath !== '/admin') {
    import("./utils/adSenseConfig").then(({ initializeAdSense }) => {
      initializeAdSense();
    }).catch(error => {
      console.error("Failed to load AdSense:", error);
    });
  }
};

// Temporarily disabled to debug blank page
// import { initializeMobileOptimizations } from "./utils/crossPlatformMobile";
// initializeMobileOptimizations();

createRoot(document.getElementById("root")!).render(<App />);

// Hide preloader after the app mounts (min duration for cinematic feel)
(() => {
  try {
    const el = document.getElementById("mf-preloader");
    if (!el) return;
    const minMs = 7000;
    window.setTimeout(() => {
      el.classList.add("mf-hide");
      window.setTimeout(() => {
        try {
          el.remove();
        } catch {
        }
      }, 650);
    }, minMs);
  } catch {
  }
})();

// Initialize AdSense after app renders
setTimeout(initializeAdSenseIfNeeded, 100);
