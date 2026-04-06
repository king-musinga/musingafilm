import { useEffect, useMemo, useState } from "react";
import { useLocation } from "react-router-dom";
import { usePublicSettings } from "@/hooks/usePublicSettings";

type Trigger = "first_visit" | "navigation";

const LS_LAST_SHOWN_AT = "ads:interstitial:lastShownAt";
const SS_SESSION_COUNT = "ads:interstitial:sessionCount";
const SS_FIRST_VISIT_DONE = "ads:interstitial:firstVisitDone";

function now() {
  return Date.now();
}

export function useInterstitialAds() {
  const location = useLocation();
  const { data: settings } = usePublicSettings();
  const [open, setOpen] = useState(false);
  const [trigger, setTrigger] = useState<Trigger | null>(null);

  const cooldownMin = useMemo(() => {
    const v = 5;
    return Number.isFinite(v) ? v : 5;
  }, []);

  const maxPerSession = useMemo(() => 3, []);

  const canShow = () => {
    if (!settings?.adsEnabled) return false;

    const lastAt = Number(localStorage.getItem(LS_LAST_SHOWN_AT) || 0);
    const cooldownMs = cooldownMin * 60 * 1000;
    if (lastAt && now() - lastAt < cooldownMs) return false;

    const sessionCount = Number(sessionStorage.getItem(SS_SESSION_COUNT) || 0);
    if (sessionCount >= maxPerSession) return false;

    return true;
  };

  const markShown = () => {
    try {
      localStorage.setItem(LS_LAST_SHOWN_AT, String(now()));
    } catch {}
    try {
      const sessionCount = Number(sessionStorage.getItem(SS_SESSION_COUNT) || 0);
      sessionStorage.setItem(SS_SESSION_COUNT, String(sessionCount + 1));
    } catch {}
  };

  const requestShow = (t: Trigger) => {
    if (!canShow()) return;
    setTrigger(t);
    setOpen(true);
    markShown();
  };

  // First visit: show once
  useEffect(() => {
    if (!settings?.adsEnabled) return;
    try {
      const done = sessionStorage.getItem(SS_FIRST_VISIT_DONE);
      if (done) return;
      sessionStorage.setItem(SS_FIRST_VISIT_DONE, "1");
      requestShow("first_visit");
    } catch {
      requestShow("first_visit");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings?.adsEnabled]);

  // Navigation: show after cooldown on route changes
  useEffect(() => {
    if (!settings?.adsEnabled) return;
    requestShow("navigation");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key]);

  return {
    open,
    trigger,
    close: () => setOpen(false),
    provider: settings?.adProvider,
    bannerUrl: settings?.adBannerUrl,
    bannerHref: null as string | null,
  };
}
