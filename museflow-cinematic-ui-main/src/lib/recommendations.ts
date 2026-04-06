import { getRecentMovieIds, getWatchProgressMap, readActivityEvents } from "@/lib/activity";

export type RecoMovie = {
  id: string;
  title: string;
  rating: number;
  year?: string;
  category?: string;
};

export type Recommendation = {
  id: string;
  score: number;
  reason: string;
};

function normalize(s: string | undefined | null) {
  return String(s || "").trim().toLowerCase();
}

function clamp(n: number, a: number, b: number) {
  return Math.max(a, Math.min(b, n));
}

function daysAgo(ts: number) {
  return (Date.now() - ts) / (1000 * 60 * 60 * 24);
}

export function computeRecommendations(movies: RecoMovie[], limit = 12): Recommendation[] {
  if (!movies || movies.length === 0) return [];

  const events = readActivityEvents();
  const recent = getRecentMovieIds(40);
  const progress = getWatchProgressMap();

  const recentSet = new Set(recent);

  const interestByCategory: Record<string, number> = {};
  for (const ev of events) {
    if (ev.t !== "view" && ev.t !== "watch_open") continue;
    const cat = normalize((ev.meta as any)?.category);
    if (!cat) continue;
    const w = ev.t === "watch_open" ? 1.8 : 1;
    const recencyBoost = 1 / (1 + daysAgo(ev.ts) / 4);
    interestByCategory[cat] = (interestByCategory[cat] || 0) + w * recencyBoost;
  }

  const completed = new Set<string>();
  const started = new Set<string>();
  for (const [id, p] of Object.entries(progress)) {
    if (p.pct >= 0.9) completed.add(id);
    if (p.pct >= 0.05) started.add(id);
  }

  const lastWatchOpen = new Map<string, number>();
  for (const ev of events) {
    if (ev.t !== "watch_open") continue;
    const prev = lastWatchOpen.get(ev.movieId) || 0;
    if (ev.ts > prev) lastWatchOpen.set(ev.movieId, ev.ts);
  }

  const scored = movies
    .filter((m) => !completed.has(m.id))
    .map((m) => {
      const r = Number.isFinite(m.rating) ? m.rating : 0;
      const year = Number(m.year) || 0;
      const cat = normalize(m.category);

      const catAffinity = cat ? (interestByCategory[cat] || 0) : 0;

      const base = r * 2.2 + clamp((year - 2017) / 2, 0, 3);
      const affinity = clamp(catAffinity, 0, 6);

      const seenPenalty = recentSet.has(m.id) ? 3 : 0;
      const startedPenalty = started.has(m.id) ? 1.5 : 0;

      const openTs = lastWatchOpen.get(m.id);
      const freshnessPenalty = openTs ? clamp(2.2 / (1 + daysAgo(openTs)), 0, 2.2) : 0;

      const score = base + affinity - seenPenalty - startedPenalty - freshnessPenalty;

      let reason = "Recommended for you";
      if (affinity >= 3 && cat) reason = `Because you like ${m.category}`;
      else if (r >= 4.2) reason = "Highly rated";
      else if (year >= new Date().getFullYear() - 1) reason = "New release";

      return { id: m.id, score, reason };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  if (events.length === 0) {
    return movies
      .slice()
      .sort((a, b) => Number(b.rating || 0) - Number(a.rating || 0))
      .slice(0, limit)
      .map((m) => ({ id: m.id, score: Number(m.rating || 0), reason: "Popular right now" }));
  }

  return scored;
}
