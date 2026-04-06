import { NextRequest, NextResponse } from "next/server";
import { authRequired } from "../../../../../middleware/auth";
import { pool } from "../../../../../connection.js";
import { ensureDbInit } from "../../../../../lib/ensureDbInit";

export async function GET(request: NextRequest) {
  const authError = authRequired(request);
  if (authError) return authError;

  try {
    await ensureDbInit();

    const userId = (request as any).user?.id;
    if (!userId) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const result = await pool.query(
      `SELECT
         m.id,
         m.title,
         m.thumbnail_url,
         m.video_url,
         m.description,
         m.year,
         m.duration,
         m.rating,
         m.category,
         wp.watched_seconds,
         wp.total_seconds,
         wp.progress_percent,
         wp.last_watched_at
       FROM watch_progress wp
       JOIN movies m ON m.id = wp.movie_id
       WHERE wp.user_id = $1
       ORDER BY wp.last_watched_at DESC
       LIMIT 20`,
      [userId]
    );

    const movies = result.rows.map((r: any) => ({
      id: r.id,
      title: r.title,
      poster: r.thumbnail_url || "",
      backdrop: r.thumbnail_url || "",
      description: r.description,
      year: r.year?.toString() || "",
      duration: r.duration || "2h",
      rating: Number(r.rating) || 0,
      category: r.category || "Drama",
      videoUrl: r.video_url,
      watchedSeconds: Number(r.watched_seconds),
      totalSeconds: Number(r.total_seconds),
      progressPercent: Number(r.progress_percent),
      lastWatchedAt: r.last_watched_at,
    }));

    return NextResponse.json({ movies });
  } catch (e) {
    console.error("GET /api/watch-progress/user:", e);
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}
