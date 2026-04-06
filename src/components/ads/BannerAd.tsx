import { useEffect, useRef, useState } from "react";
import { Card } from "@/components/ui/card";

interface BannerAdProps {
  placement: "top" | "bottom";
  className?: string;
}

interface AdConfig {
  enabled: boolean;
  network: string;
  clientId: string;
  slotId: string;
  placement: string;
  customCode: string;
}

function BannerAd({ placement, className = "" }: BannerAdProps) {
  const adRef = useRef<HTMLDivElement>(null);
  const [adConfig, setAdConfig] = useState<AdConfig | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    // Load ad configuration from localStorage
    try {
      const adConfigs = JSON.parse(localStorage.getItem("adConfigs") || "{}");
      const bannerConfig = adConfigs.banner;
      
      if (bannerConfig && bannerConfig.enabled) {
        setAdConfig(bannerConfig);
      }
    } catch (error) {
      console.error("Failed to load ad configuration:", error);
    }
  }, []);

  useEffect(() => {
    if (!adConfig || !adRef.current) return;

    const loadAd = () => {
      const container = adRef.current;
      if (!container) return;

      // Clear previous ad content
      container.innerHTML = "";

      if (adConfig.network === "adsense") {
        // Google AdSense implementation with responsive sizing
        const adElement = document.createElement("ins");
        adElement.className = "adsbygoogle";
        adElement.style.display = "block";
        adElement.style.width = "100%";
        // Responsive height based on placement and screen size
        const isMobile = window.innerWidth < 640;
        const isTablet = window.innerWidth >= 640 && window.innerWidth < 1024;
        
        if (placement === "top") {
          adElement.style.height = isMobile ? "50px" : isTablet ? "70px" : "90px";
        } else {
          adElement.style.height = isMobile ? "200px" : isTablet ? "225px" : "250px";
        }
        
        adElement.setAttribute("data-ad-client", "ca-pub-6237436367537564");
        adElement.setAttribute("data-ad-slot", "8428562384");
        adElement.setAttribute("data-ad-format", "auto");
        adElement.setAttribute("data-full-width-responsive", "true");

        container.appendChild(adElement);

        // Load AdSense script with user's client ID
        if (!window.adsbygoogle) {
          const script = document.createElement("script");
          script.src = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-6237436367537564";
          script.async = true;
          script.crossOrigin = "anonymous";
          document.head.appendChild(script);
        }

        // Push ad to AdSense
        try {
          (window.adsbygoogle = window.adsbygoogle || []).push({});
          setIsLoaded(true);
        } catch (error) {
          console.error("AdSense error:", error);
        }
      } else {
        // Custom ad code for other networks
        const wrapper = document.createElement("div");
        wrapper.innerHTML = adConfig.customCode;
        container.appendChild(wrapper);
        setIsLoaded(true);
      }
    };

    // Small delay to ensure DOM is ready
    const timer = setTimeout(loadAd, 100);
    return () => clearTimeout(timer);
  }, [adConfig, placement]);

  if (!adConfig || !adConfig.enabled) {
    return null;
  }

  return (
    <Card className={`border-border/30 bg-background/50 backdrop-blur ${className}`}>
      <div className="p-1.5 sm:p-2 md:p-3 text-center">
        <div className="text-xs text-muted-foreground mb-1 sm:mb-2">Advertisement</div>
        <div 
          ref={adRef} 
          className="w-full flex justify-center items-center"
          style={{ 
            minHeight: placement === "top" 
              ? "50px sm:70px md:90px" 
              : "200px sm:225px md:250px" 
          }}
        >
          {!isLoaded && (
            <div className="w-full h-12 sm:h-14 md:h-16 lg:h-20 bg-muted/20 rounded flex items-center justify-center">
              <div className="text-xs sm:text-xs md:text-sm text-muted-foreground">Loading ad...</div>
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}

export default BannerAd;

// Add TypeScript declaration for adsbygoogle
declare global {
  interface Window {
    adsbygoogle: any[];
  }
}
