import { useEffect, useRef, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { ExternalLink } from "lucide-react";

interface NativeAdProps {
  index: number;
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

function NativeAd({ index, className = "" }: NativeAdProps) {
  const adRef = useRef<HTMLDivElement>(null);
  const [adConfig, setAdConfig] = useState<AdConfig | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [adKey, setAdKey] = useState(0); // Force re-render key

  useEffect(() => {
    // Load ad configuration from localStorage
    try {
      const adConfigs = JSON.parse(localStorage.getItem("adConfigs") || "{}");
      const nativeConfig = adConfigs.native;
      
      if (nativeConfig && nativeConfig.enabled) {
        setAdConfig(nativeConfig);
      }
    } catch (error) {
      console.error("Failed to load ad configuration:", error);
    }
  }, []);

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
          console.error("AdSense native ad error:", error);
          setIsLoaded(false);
        }
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [adConfig, index]);

  if (!adConfig || !adConfig.enabled) {
    return null;
  }

  return (
    <Card className={`border-border/30 bg-background/50 backdrop-blur hover:shadow-lg transition-all duration-300 ${className}`}>
      <CardContent className="p-3 sm:p-4">
        <div className="flex items-center gap-2 mb-2">
          <div className="text-xs text-muted-foreground">Sponsored</div>
          <ExternalLink className="h-3 w-3 text-muted-foreground" />
        </div>
        
        <div 
          ref={adRef}
          key={adKey}
          className="w-full flex justify-center items-center"
          style={{ 
            minHeight: "150px",
            minWidth: "250px", // Ensure minimum width for fluid ads
            width: "100%"
          }}
        >
          {adConfig.network === "adsense" ? (
            <ins
              className="adsbygoogle block"
              style={{ 
                width: '100%', 
                height: '250px',
                display: 'block',
                minWidth: '250px'
              }}
              data-ad-client="ca-pub-6237436367537564"
              data-ad-slot="8428562384"
              data-ad-format="rectangle"
            />
          ) : adConfig.customCode ? (
            <div 
              dangerouslySetInnerHTML={{ __html: adConfig.customCode }}
            />
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

export default NativeAd;

// Add TypeScript declaration for adsbygoogle
declare global {
  interface Window {
    adsbygoogle: any[];
  }
}
