import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";

type Props = {
  videoUrl: string;
  onDone: () => void;
};

export default function PrerollAdOverlay({ videoUrl, onDone }: Props) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [canSkip, setCanSkip] = useState(false);

  const normalizedUrl = useMemo(() => String(videoUrl || ""), [videoUrl]);

  useEffect(() => {
    const t = window.setTimeout(() => setCanSkip(true), 5000);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <div className="absolute inset-0 z-[60] bg-black">
      <div className="absolute top-4 right-4 z-[61] flex items-center gap-2">
        <Button
          size="sm"
          variant="secondary"
          onClick={onDone}
          disabled={!canSkip}
        >
          {canSkip ? "Skip Ad" : "Skip in 5s"}
        </Button>
      </div>

      <video
        ref={videoRef}
        className="w-full h-full object-contain"
        src={normalizedUrl}
        autoPlay
        muted
        controls={false}
        playsInline
        onEnded={onDone}
        onError={onDone}
      />
    </div>
  );
}
