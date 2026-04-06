export type ActivityEventType = "view" | "watch_open" | "watch_progress";

export type ActivityEvent = {
  t: ActivityEventType;
  movieId: string;
  ts: number;
  meta?: Record<string, unknown>;
};

const EVENTS_KEY = "activity:events:v1";
const MAX_EVENTS = 800;

function safeParseEvents(raw: string | null): ActivityEvent[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((e) => {
        if (!e || typeof e !== "object") return null;
        const t = (e as any).t as ActivityEventType;
        const movieId = String((e as any).movieId || "");
        const ts = Number((e as any).ts || 0);
        const meta = (e as any).meta;
        if (!movieId || !ts || (t !== "view" && t !== "watch_open" && t !== "watch_progress")) return null;
        return { t, movieId, ts, meta: meta && typeof meta === "object" ? (meta as Record<string, unknown>) : undefined };
      })
      .filter(Boolean) as ActivityEvent[];
  } catch {
    return [];
  }
}

export function readActivityEvents(): ActivityEvent[] {
  try {
    return safeParseEvents(localStorage.getItem(EVENTS_KEY));
  } catch {
    return [];
  }
}

export function appendActivityEvent(event: Omit<ActivityEvent, "ts"> & { ts?: number }): void {
  const e: ActivityEvent = {
    t: event.t,
    movieId: String(event.movieId),
    ts: typeof event.ts === "number" ? event.ts : Date.now(),
    meta: event.meta,
  };

  try {
    const existing = readActivityEvents();
    const next = [e, ...existing].slice(0, MAX_EVENTS);
    localStorage.setItem(EVENTS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

export function getRecentMovieIds(limit = 30): string[] {
  const events = readActivityEvents();
  const seen = new Set<string>();
  const ids: string[] = [];
  for (const ev of events) {
    if (ev.t !== "view" && ev.t !== "watch_open") continue;
    if (seen.has(ev.movieId)) continue;
    seen.add(ev.movieId);
    ids.push(ev.movieId);
    if (ids.length >= limit) break;
  }
  return ids;
}

export function getWatchProgressMap(): Record<string, { seconds: number; pct: number; ts: number }> {
  const events = readActivityEvents();
  const map: Record<string, { seconds: number; pct: number; ts: number }> = {};
  for (const ev of events) {
    if (ev.t !== "watch_progress") continue;
    const pct = Number((ev.meta as any)?.pct ?? NaN);
    const seconds = Number((ev.meta as any)?.seconds ?? NaN);
    if (!Number.isFinite(pct) && !Number.isFinite(seconds)) continue;
    if (!map[ev.movieId] || map[ev.movieId].ts < ev.ts) {
      map[ev.movieId] = {
        pct: Number.isFinite(pct) ? pct : 0,
        seconds: Number.isFinite(seconds) ? seconds : 0,
        ts: ev.ts,
      };
    }
  }
  return map;
}
