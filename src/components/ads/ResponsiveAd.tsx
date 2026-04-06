import React, { useEffect, useRef, useState } from "react";
import { Card } from "@/components/ui/card";

interface ResponsiveAdProps {
  placement: "top" | "sidebar" | "footer" | "in-content" | "mobile-banner";
  className?: string;
  size?: "banner" | "rectangle" | "skyscraper" | "square" | "responsive";
}

interface AdConfig {
  enabled: boolean;
  network: string;
  clientId: string;
  slotId: string;
  placement: string;
  customCode: string;
}

const ResponsiveAd: React.FC<ResponsiveAdProps> = ({ 
  placement, 
  className = "", 
  size = "responsive" 
}) => {
  const adRef = useRef<HTMLDivElement>(null);
  const [adConfig, setAdConfig] = useState<AdConfig | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [adKey, setAdKey] = useState(0); // Force re-render key

  useEffect(() => {
    // Load ad configuration from localStorage
    try {
      const adConfigs = JSON.parse(localStorage.getItem("adConfigs") || "{}");
      const config = adConfigs[placement] || adConfigs.banner;
      
      if (config && config.enabled) {
        setAdConfig(config);
      }
    } catch (error) {
      console.error("Failed to load ad configuration:", error);
    }
  }, [placement]);

  useEffect(() => {
    if (!adConfig || !adRef.current) return;

    // Force re-render to ensure clean DOM state
    setAdKey(prev => prev + 1);

    // Set up ad after component has rendered
    const timer = setTimeout(() => {
      if (adRef.current && adConfig.network === "adsense" && window.adsbygoogle) {
        try {
          (window.adsbygoogle = window.adsbygoogle || []).push({});
          setIsLoaded(true);
        } catch (error) {
          console.error("Failed to load AdSense ad:", error);
          setIsLoaded(false);
        }
      }
    }, 100);

    return () => clearTimeout(timer);
  }, [adConfig, placement, size]);

  const getAdSize = (placement: string, size: string) => {
    const sizes = {
      top: { width: '100%', height: '90px' },
      sidebar: { width: '300px', height: '250px' },
      footer: { width: '728px', height: '90px' },
      "in-content": { width: '100%', height: '250px' },
      "mobile-banner": { width: '100%', height: '50px' },
      responsive: { width: '100%', height: 'auto' }
    };
    return sizes[placement as keyof typeof sizes] || sizes.responsive;
  };

  if (!adConfig) {
    return null;
  }

  const adSize = getAdSize(placement, size);

  return (
    <Card className={`ad-container ${className}`}>
      <div 
        ref={adRef}
        key={adKey}
        className="w-full overflow-hidden"
        style={{ minHeight: adSize.height }}
      >
        {adConfig.network === "adsense" ? (
          <ins
            className="adsbygoogle block"
            style={{ 
              width: adSize.width, 
              height: adSize.height,
              display: 'block'
            }}
            data-ad-client={adConfig.clientId}
            data-ad-slot={adConfig.slotId}
            data-ad-format="auto"
            data-full-width-responsive="true"
          />
        ) : adConfig.customCode ? (
          <div 
            dangerouslySetInnerHTML={{ __html: adConfig.customCode }}
          />
        ) : null}
      </div>
    </Card>
  );
};

// Add TypeScript declaration for adsbygoogle
declare global {
  interface Window {
    adsbygoogle: any[];
  }
}

export default ResponsiveAd;
