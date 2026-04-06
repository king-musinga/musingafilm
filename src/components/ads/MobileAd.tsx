import React, { useEffect, useRef, useState } from "react";
import { Card } from "@/components/ui/card";
import { useDeviceDetection } from "@/hooks/useDeviceDetection";

interface MobileAdProps {
  placement: "mobile-banner" | "mobile-interstitial" | "mobile-sticky";
  className?: string;
  onClose?: () => void;
}

interface AdConfig {
  enabled: boolean;
  network: string;
  clientId: string;
  slotId: string;
  placement: string;
  customCode: string;
}

const MobileAd: React.FC<MobileAdProps> = ({ 
  placement, 
  className = "", 
  onClose 
}) => {
  const adRef = useRef<HTMLDivElement>(null);
  const [adConfig, setAdConfig] = useState<AdConfig | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isVisible, setIsVisible] = useState(true);
  const { isMobile, isTablet, deviceType } = useDeviceDetection();

  useEffect(() => {
    // Only load ads on mobile devices
    if (!isMobile) return;

    // Load ad configuration from localStorage
    try {
      const adConfigs = JSON.parse(localStorage.getItem("adConfigs") || "{}");
      const config = adConfigs.mobile || adConfigs.banner;
      
      if (config && config.enabled) {
        setAdConfig(config);
      }
    } catch (error) {
      console.error("Failed to load ad configuration:", error);
    }
  }, [isMobile]);

  useEffect(() => {
    if (!adConfig || !adRef.current || !isMobile) return;

    const adElement = adRef.current;
    let adIns: HTMLElement | null = null;
    
    // Use React-safe clearing method
    try {
      adElement.innerHTML = '';
    } catch (error) {
      console.error("Failed to clear ad element:", error);
      return;
    }

    if (adConfig.network === "adsense") {
      // Create mobile-optimized AdSense ad
      const ins = document.createElement('ins');
      ins.className = 'adsbygoogle';
      ins.style.display = 'block';
      ins.setAttribute('data-ad-client', adConfig.clientId);
      ins.setAttribute('data-ad-slot', adConfig.slotId);
      ins.setAttribute('data-ad-format', 'auto');
      ins.setAttribute('data-full-width-responsive', 'true');
      
      // Set mobile-specific sizes
      const adSize = getMobileAdSize(placement);
      ins.style.width = adSize.width;
      ins.style.height = adSize.height;
      
      try {
        adElement.appendChild(ins);
        adIns = ins;

        // Only push ad if element is still in DOM and AdSense is ready
        if (window.adsbygoogle && document.contains(ins)) {
          (window.adsbygoogle = window.adsbygoogle || []).push({});
          setIsLoaded(true);
        }
      } catch (error) {
        console.error("Failed to append ad element:", error);
        setIsLoaded(false);
      }
    } else if (adConfig.customCode) {
      try {
        // Use custom ad code
        adElement.innerHTML = adConfig.customCode;
        setIsLoaded(true);
      } catch (error) {
        console.error("Failed to set custom ad code:", error);
        setIsLoaded(false);
      }
    }

    // Minimal cleanup - just clear the content
    return () => {
      if (adElement) {
        try {
          adElement.innerHTML = '';
        } catch (error) {
          // Ignore cleanup errors
        }
      }
    };
  }, [adConfig, placement, isMobile]);

  const getMobileAdSize = (placement: string) => {
    switch (placement) {
      case "mobile-banner":
        return { width: '100%', height: '50px' }; // Small banner for mobile
      case "mobile-interstitial":
        return { width: '100%', height: '250px' }; // Medium rectangle
      case "mobile-sticky":
        return { width: '100%', height: '90px' }; // Larger sticky ad
      default:
        return { width: '100%', height: 'auto' };
    }
  };

  const getMobileClasses = () => {
    const baseClasses = "w-full overflow-hidden";
    
    switch (placement) {
      case "mobile-banner":
        return `${baseClasses} max-h-12 sm:hidden`; // Only visible on mobile
      case "mobile-interstitial":
        return `${baseClasses} max-h-64 sm:max-h-80`; // Responsive height
      case "mobile-sticky":
        return `${baseClasses} fixed bottom-0 left-0 right-0 z-50 bg-white dark:bg-black`; // Sticky at bottom
      default:
        return baseClasses;
    }
  };

  const handleClose = () => {
    setIsVisible(false);
    onClose?.();
  };

  // Don't render on non-mobile devices
  if (!isMobile || !isVisible) {
    return null;
  }

  if (!adConfig) {
    return null;
  }

  return (
    <div className={`mobile-ad-container ${getMobileClasses()} ${className}`}>
      <Card className="w-full p-1 sm:p-2 bg-transparent border-none shadow-none">
        <div className="relative">
          <div 
            ref={adRef} 
            className="w-full min-h-[50px] flex items-center justify-center"
          >
            {!isLoaded && (
              <div className="w-full h-12 bg-muted/20 rounded flex items-center justify-center">
                <div className="text-xs text-muted-foreground">Loading mobile ad...</div>
              </div>
            )}
          </div>
          
          {/* Close button for sticky ads */}
          {placement === "mobile-sticky" && (
            <button
              onClick={handleClose}
              className="absolute top-2 right-2 bg-black/50 text-white rounded-full w-6 h-6 flex items-center justify-center text-xs hover:bg-black/70 transition-colors"
              aria-label="Close ad"
            >
              ×
            </button>
          )}
          
          {/* Ad indicator */}
          <div className="absolute top-1 right-1 bg-black/50 px-1 py-0.5 rounded text-[10px] text-white opacity-0 hover:opacity-100 transition-opacity">
            Ad
          </div>
        </div>
      </Card>
    </div>
  );
};


// Add TypeScript declaration for adsbygoogle
declare global {
  interface Window {
    adsbygoogle: any[];
  }
}

export default MobileAd;
