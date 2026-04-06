// Google AdSense Configuration and Optimization Utility

export interface AdSenseConfig {
  clientId: string;
  slots: {
    top: string;
    sidebar: string;
    footer: string;
    inContent: string;
    mobileBanner: string;
    mobileSticky: string;
  };
  enabled: boolean;
  network: string;
}

export const DEFAULT_ADSENSE_CONFIG: AdSenseConfig = {
  clientId: "ca-pub-6237436367537564",
  slots: {
    top: "8428562384",
    sidebar: "8428562385",
    footer: "8428562386",
    inContent: "8428562387",
    mobileBanner: "8428562388",
    mobileSticky: "8428562389"
  },
  enabled: true,
  network: "adsense"
};

export const NATIVE_AD_CONFIG = {
  layoutKey: "-6t+ed+2i-1n-4w",
  format: "fluid",
  layout: "in-article"
};

// Initialize AdSense configuration
export const initializeAdSenseConfig = () => {
  try {
    const existingConfig = localStorage.getItem("adConfigs");
    if (!existingConfig) {
      const config = {
        banner: DEFAULT_ADSENSE_CONFIG,
        sidebar: DEFAULT_ADSENSE_CONFIG,
        footer: DEFAULT_ADSENSE_CONFIG,
        inContent: DEFAULT_ADSENSE_CONFIG,
        mobile: DEFAULT_ADSENSE_CONFIG,
        native: {
          enabled: true,
          network: "adsense",
          clientId: DEFAULT_ADSENSE_CONFIG.clientId,
          slotId: DEFAULT_ADSENSE_CONFIG.slots.inContent,
          placement: "in-content",
          customCode: "",
          layoutKey: NATIVE_AD_CONFIG.layoutKey
        }
      };
      localStorage.setItem("adConfigs", JSON.stringify(config));
    }
  } catch (error) {
    console.error("Failed to initialize AdSense config:", error);
  }
};

// Get ad configuration for specific placement
export const getAdConfig = (placement: string) => {
  try {
    const configs = JSON.parse(localStorage.getItem("adConfigs") || "{}");
    return configs[placement] || configs.banner || DEFAULT_ADSENSE_CONFIG;
  } catch (error) {
    console.error("Failed to get ad config:", error);
    return DEFAULT_ADSENSE_CONFIG;
  }
};

// Update ad configuration
export const updateAdConfig = (placement: string, config: Partial<AdSenseConfig>) => {
  try {
    const configs = JSON.parse(localStorage.getItem("adConfigs") || "{}");
    configs[placement] = { ...configs[placement], ...config };
    localStorage.setItem("adConfigs", JSON.stringify(configs));
  } catch (error) {
    console.error("Failed to update ad config:", error);
  }
};

// Load AdSense script
export const loadAdSenseScript = () => {
  if (typeof window !== 'undefined' && !window.adsbygoogle) {
    // Check if script already exists to prevent duplicate injection
    const existingScript = document.querySelector('script[src*="adsbygoogle.js"]');
    if (existingScript) {
      console.log('AdSense script already loaded');
      return;
    }
    
    const script = document.createElement('script');
    script.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + DEFAULT_ADSENSE_CONFIG.clientId;
    script.async = true;
    script.crossOrigin = 'anonymous';
    script.onerror = () => console.error('Failed to load AdSense script');
    script.onload = () => console.log('AdSense script loaded successfully');
    
    // Safely append to head with error handling
    try {
      if (document.head) {
        document.head.appendChild(script);
      }
    } catch (error) {
      console.error('Failed to append AdSense script to head:', error);
    }
  }
};

// Responsive ad sizes based on screen size
export const getResponsiveAdSizes = () => {
  const width = window.innerWidth;
  
  if (width <= 480) {
    // Mobile
    return {
      banner: [320, 50],
      rectangle: [300, 250],
      square: [250, 250]
    };
  } else if (width <= 768) {
    // Tablet
    return {
      banner: [468, 60],
      rectangle: [336, 280],
      square: [300, 250]
    };
  } else {
    // Desktop
    return {
      banner: [728, 90],
      rectangle: [336, 280],
      square: [300, 250],
      skyscraper: [160, 600],
      leaderboard: [728, 90]
    };
  }
};

// Ad placement optimization
export const getOptimalAdPlacement = (placement: string, contentType: string) => {
  const placements = {
    top: {
      sizes: getResponsiveAdSizes().banner,
      format: 'auto',
      responsive: true,
      position: 'above-fold'
    },
    sidebar: {
      sizes: getResponsiveAdSizes().skyscraper || [300, 250],
      format: 'rectangle',
      responsive: true,
      position: 'sidebar'
    },
    footer: {
      sizes: getResponsiveAdSizes().banner,
      format: 'auto',
      responsive: true,
      position: 'below-content'
    },
    inContent: {
      sizes: getResponsiveAdSizes().rectangle,
      format: 'rectangle',
      responsive: true,
      position: 'in-content'
    },
    mobileBanner: {
      sizes: getResponsiveAdSizes().banner,
      format: 'auto',
      responsive: true,
      position: 'mobile-top'
    },
    mobileSticky: {
      sizes: [320, 50],
      format: 'banner',
      responsive: true,
      position: 'mobile-sticky'
    }
  };

  return placements[placement as keyof typeof placements] || placements.top;
};

// AdSense compliance utilities
export const ensureAdSenseCompliance = () => {
  try {
    // Ensure no more than 3 ads per page (Google policy)
    const adElements = document.querySelectorAll('.adsbygoogle');
    if (adElements.length > 3) {
      console.warn('Too many ads on page. Google AdSense allows maximum 3 ads per page.');
      // Hide excess ads safely
      for (let i = 3; i < adElements.length; i++) {
        const ad = adElements[i] as HTMLElement;
        if (ad && ad.style) {
          ad.style.display = 'none';
        }
      }
    }

    // Ensure ads are not placed too close together
    const adContainers = document.querySelectorAll('.ad-container');
    if (adContainers.length > 1) {
      for (let i = 1; i < adContainers.length; i++) {
        const container = adContainers[i] as HTMLElement;
        const prevContainer = adContainers[i - 1] as HTMLElement;
        
        if (container && prevContainer && container.getBoundingClientRect && prevContainer.getBoundingClientRect) {
          const distance = Math.abs(
            container.getBoundingClientRect().top - 
            prevContainer.getBoundingClientRect().top
          );
          
          if (distance < 200) { // Minimum 200px between ads
            console.warn('Ads too close together. Adjusting spacing.');
            if (container.style) {
              container.style.marginTop = '200px';
            }
          }
        }
      }
    }
  } catch (error) {
    console.error('Error ensuring AdSense compliance:', error);
  }
};

// Initialize AdSense with proper configuration
export const initializeAdSense = () => {
  initializeAdSenseConfig();
  loadAdSenseScript();
  
  // Ensure compliance after page load
  setTimeout(ensureAdSenseCompliance, 1000);
};

// Export for use in components
export default {
  DEFAULT_ADSENSE_CONFIG,
  NATIVE_AD_CONFIG,
  initializeAdSense,
  getAdConfig,
  updateAdConfig,
  getResponsiveAdSizes,
  getOptimalAdPlacement,
  ensureAdSenseCompliance
};
