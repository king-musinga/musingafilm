// Social Media Configuration
// These values will be fetched from the admin settings API
// If the API is not available, fallback defaults will be used

import { API_BASE } from "./api";

let cachedSettings: any = null;
let settingsFetchTime = 0;
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

async function fetchSocialSettings() {
  const now = Date.now();
  
  // Return cached settings if still valid
  if (cachedSettings && (now - settingsFetchTime) < CACHE_DURATION) {
    return cachedSettings;
  }

  try {
    const response = await fetch(`${API_BASE}/api/settings`);
    if (!response.ok) throw new Error("Failed to fetch settings");
    
    const data = await response.json();
    cachedSettings = data;
    settingsFetchTime = now;
    return data;
  } catch (error) {
    console.error("Failed to fetch social media settings:", error);
    // Return cached settings even if expired, or defaults
    return cachedSettings || getDefaultSettings();
  }
}

function getDefaultSettings() {
  return {
    facebook: { url: "https://facebook.com/", username: "" },
    instagram: { url: "https://instagram.com/", username: "" },
    youtube: { url: "https://youtube.com/", username: "" },
    whatsapp: { url: "https://wa.me/", number: "" },
    twitter: { url: "https://twitter.com/", username: "" },
    tiktok: { url: "https://tiktok.com/@", username: "" },
  };
}

export async function getSocialMediaLinks() {
  const settings = await fetchSocialSettings();
  
  return {
    facebook: {
      url: settings.facebookUrl || "https://facebook.com/",
      username: settings.facebookUrl?.split("facebook.com/").pop() || "",
    },
    instagram: {
      url: settings.instagramUrl || "https://instagram.com/",
      username: settings.instagramUrl?.split("instagram.com/").pop() || "",
    },
    youtube: {
      url: settings.youtubeUrl || "https://youtube.com/",
      username: settings.youtubeUrl?.split("youtube.com/").pop() || "",
    },
    whatsapp: {
      url: settings.whatsappUrl || "https://wa.me/",
      number: settings.whatsappUrl?.split("wa.me/").pop() || "",
    },
    twitter: {
      url: settings.twitterUrl || "https://twitter.com/",
      username: settings.twitterUrl?.split("twitter.com/").pop() || "",
    },
    tiktok: {
      url: settings.tiktokUrl || "https://tiktok.com/@",
      username: settings.tiktokUrl?.split("tiktok.com/@").pop() || "",
    },
  };
}

// Deprecated: Use getSocialMediaLinks() instead
export const SOCIAL_MEDIA = {
  facebook: { url: "https://facebook.com/", username: "YOUR_FACEBOOK_PAGE" },
  instagram: { url: "https://instagram.com/", username: "YOUR_INSTAGRAM_USERNAME" },
  youtube: { url: "https://youtube.com/", username: "YOUR_YOUTUBE_CHANNEL" },
  whatsapp: { url: "https://wa.me/", number: "YOUR_WHATSAPP_NUMBER" },
  twitter: { url: "https://twitter.com/", username: "YOUR_TWITTER_HANDLE" },
  tiktok: { url: "https://tiktok.com/@", username: "YOUR_TIKTOK_USERNAME" },
};

// Share Settings
export const SHARE_CONFIG = {
  appName: "My Cinema",
  appUrl: typeof window !== "undefined" ? window.location.origin : "http://localhost:8081",
};
