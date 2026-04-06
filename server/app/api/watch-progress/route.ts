import { NextRequest, NextResponse } from "next/server";
import { authRequired } from "../../../../middleware/auth";
import { pool } from "../../../../connection.js";
import { ensureDbInit } from "../../../../lib/ensureDbInit";

export async function POST(request: NextRequest) {
  const authError = authRequired(request);
  if (authError) return authError;

  try {
    await ensureDbInit();
    const { movieId, watchedSeconds, totalSeconds } = await request.json();

    if (!movieId || typeof watchedSeconds !== "number" || typeof totalSeconds !== "number") {
      return NextResponse.json({ message: "Invalid fields" }, { status: 400 });
    }

    const userId = (request as any).user?.id;
    if (!userId) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const result = await pool.query(
      `INSERT INTO watch_progress (user_id, movie_id, watched_seconds, total_seconds, last_watched_at)
       VALUES ($1, $2, $3, $4, NOW())
       ON CONFLICT (user_id, movie_id)
       DO UPDATE SET
         watched_seconds = EXCLUDED.watched_seconds,
         total_seconds = EXCLUDED.total_seconds,
         last_watched_at = NOW()
       RETURNING id, progress_percent`,
      [userId, movieId, watchedSeconds, totalSeconds]
    );

    return NextResponse.json({
      success: true,
      progressId: result.rows[0].id,
      progressPercent: Number(result.rows[0].progress_percent),
    });
  } catch (e) {
    console.error("POST /api/watch-progress:", e);
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}
