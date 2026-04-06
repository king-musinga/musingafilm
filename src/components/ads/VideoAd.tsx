import { useEffect, useRef, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { X, SkipForward, Volume2, VolumeX } from "lucide-react";

interface VideoAdProps {
  onAdComplete: () => void;
  onSkip: () => void;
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

function VideoAd({ onAdComplete, onSkip, className = "" }: VideoAdProps) {
  const adRef = useRef<HTMLDivElement>(null);
  const [adConfig, setAdConfig] = useState<AdConfig | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [countdown, setCountdown] = useState(5);
  const [canSkip, setCanSkip] = useState(false);
  const [adKey, setAdKey] = useState(0); // Force re-render key

  useEffect(() => {
    // Load ad configuration from localStorage
    try {
      const adConfigs = JSON.parse(localStorage.getItem("adConfigs") || "{}");
      const videoConfig = adConfigs.video;
      
      if (videoConfig && videoConfig.enabled) {
        setAdConfig(videoConfig);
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
          setIsPlaying(true);
        } catch (error) {
          console.error("AdSense video ad error:", error);
          setIsLoaded(false);
        }
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [adConfig]);

  useEffect(() => {
    if (!isPlaying) return;

    const countdownTimer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          setCanSkip(true);
          clearInterval(countdownTimer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(countdownTimer);
  }, [isPlaying]);

  const handleSkip = () => {
    if (canSkip) {
      onSkip();
    }
  };

  const handleMuteToggle = () => {
    setIsMuted(!isMuted);
  };

  if (!adConfig || !adConfig.enabled) {
    useEffect(() => {
      onAdComplete();
    }, [onAdComplete]);
    return null;
  }

  return (
    <Card className={`w-full max-w-2xl mx-auto ${className}`}>
      <CardContent className="p-0 relative">
        <div 
          ref={adRef}
          key={adKey}
          className="relative w-full aspect-video bg-black"
        >
          {adConfig.network === "adsense" ? (
            <ins
              className="adsbygoogle block"
              style={{ 
                width: '100%', 
                height: '100%',
                display: 'block'
              }}
              data-ad-client="ca-pub-6237436367537564"
              data-ad-slot="8428562384"
              data-ad-format="video"
            />
          ) : adConfig.customCode ? (
            <div 
              dangerouslySetInnerHTML={{ __html: adConfig.customCode }}
            />
          ) : null}
          
          {/* Video controls overlay */}
          <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleMuteToggle}
                  className="text-white hover:bg-white/20"
                >
                  {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                </Button>
                <span className="text-white text-sm">Ad • {countdown}s</span>
              </div>
              
              <div className="flex items-center gap-2">
                {canSkip && (
                  <Button
                    onClick={handleSkip}
                    className="bg-red-600 hover:bg-red-700 text-white"
                  >
                    Skip Ad
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onSkip}
                  className="text-white hover:bg-white/20"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default VideoAd;

// Add TypeScript declaration for adsbygoogle
declare global {
  interface Window {
    adsbygoogle: any[];
  }
}
