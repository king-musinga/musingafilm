import { useEffect, useRef } from "react";
import apiService from "@/services/api";
import { Button } from "@/components/ui/button";

declare global {
  interface Window {
    adsbygoogle?: any[];
  }
}

type Props = {
  open: boolean;
  onClose: () => void;
  provider?: string | null;
  bannerUrl?: string | null;
  bannerHref?: string | null;
  adsenseSlot?: string | null;
};

export default function InterstitialAdModal({
  open,
  onClose,
  provider,
  bannerUrl,
  bannerHref,
  adsenseSlot,
}: Props) {
  const pushedRef = useRef(false);

  useEffect(() => {
    if (!open) {
      pushedRef.current = false;
      return;
    }

    if (provider === "google") {
      const clientId = import.meta.env.VITE_ADSENSE_CLIENT;
      if (!clientId) return;
      if (!adsenseSlot) return;

      if (!pushedRef.current) {
        pushedRef.current = true;
        try {
          (window.adsbygoogle = window.adsbygoogle || []).push({});
        } catch {
          // ignore
        }
      }
    }
  }, [open, provider, adsenseSlot]);

  if (!open) return null;

  const customSrc = bannerUrl ? apiService.getImageUrl(bannerUrl) : null;

  return (
    <div className="fixed inset-0 z-[80]">
      <div className="absolute inset-0 bg-black/70" onClick={onClose} />
      <div className="absolute inset-0 flex items-center justify-center p-4">
        <div className="w-full max-w-2xl rounded-xl bg-background border border-white/10 shadow-2xl overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
            <div className="text-sm font-medium">Advertisement</div>
            <Button size="sm" variant="secondary" onClick={onClose}>Close</Button>
          </div>

          <div className="p-4">
            {provider === "google" && import.meta.env.VITE_ADSENSE_CLIENT && adsenseSlot ? (
              <ins
                className="adsbygoogle"
                style={{ display: "block" }}
                data-ad-client={String(import.meta.env.VITE_ADSENSE_CLIENT)}
                data-ad-slot={String(adsenseSlot)}
                data-ad-format="auto"
                data-full-width-responsive="true"
              />
            ) : customSrc ? (
              bannerHref ? (
                <a href={bannerHref} target="_blank" rel="noreferrer" className="block">
                  <img
                    src={customSrc}
                    alt="Advertisement"
                    className="w-full rounded-lg border border-white/10 object-cover"
                  />
                </a>
              ) : (
                <img
                  src={customSrc}
                  alt="Advertisement"
                  className="w-full rounded-lg border border-white/10 object-cover"
                />
              )
            ) : (
              <div className="text-sm text-muted-foreground">No ad configured.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
