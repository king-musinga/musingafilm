import { useEffect } from "react";

type Props = {
  provider?: string | null;
};

export default function AdProviderScript({ provider }: Props) {
  useEffect(() => {
    if (provider !== "google") return;

    const clientId = import.meta.env.VITE_ADSENSE_CLIENT;
    if (!clientId) return;

    const existing = document.querySelector(
      'script[data-ads-provider="google-adsense"]'
    ) as HTMLScriptElement | null;
    if (existing) return;

    const script = document.createElement("script");
    script.async = true;
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
      String(clientId)
    )}`;
    script.crossOrigin = "anonymous";
    script.dataset.adsProvider = "google-adsense";
    document.head.appendChild(script);
  }, [provider]);

  return null;
}
