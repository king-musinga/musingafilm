import { NextRequest, NextResponse } from "next/server";
import { pool } from "../../../../../connection.js";
import { ensureDbInit } from "../../../../../lib/ensureDbInit";
import { authRequired, getOptionalAuthUser } from "../../../../../middleware/auth";

// GET /api/movies/:id/rating — aggregate stats; includes userRating when logged in
export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    await ensureDbInit();
    const movieId = Number(params.id);
    if (!movieId || Number.isNaN(movieId)) {
      return NextResponse.json({ message: "Invalid movie id" }, { status: 400 });
    }

    const statsRes = await pool.query(
      `SELECT ROUND(AVG(rating), 1) AS avg_rating, COUNT(*)::int AS rating_count
       FROM movie_ratings WHERE movie_id = $1`,
      [movieId]
    );
    const row = (statsRes as any)?.rows?.[0] || {};
    const avg =
      row.avg_rating !== null && row.avg_rating !== undefined
        ? Number(row.avg_rating)
        : 0;
    const count = Number(row.rating_count || 0);

    const user = getOptionalAuthUser(request);
    let userRating: number | null = null;
    if (user) {
      const rRes = await pool.query(
        `SELECT rating FROM movie_ratings WHERE movie_id = $1 AND user_id = $2 LIMIT 1`,
        [movieId, user.id]
      );
      const r = (rRes as any)?.rows?.[0];
      userRating = r ? Number(r.rating) : null;
    }

    return NextResponse.json({ avg, count, userRating });
  } catch (e) {
    console.error("GET /movies/:id/rating:", e);
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}

// POST /api/movies/:id/rating — body: { rating: 1..5 } (same scale as UI stars)
export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  const authError = authRequired(request);
  if (authError) return authError;

  try {
    await ensureDbInit();
    const movieId = Number(params.id);
    if (!movieId || Number.isNaN(movieId)) {
      return NextResponse.json({ message: "Invalid movie id" }, { status: 400 });
    }

    const user = (request as any).user as { id?: number | string } | undefined;
    const userId = Number(user?.id);
    if (!userId || Number.isNaN(userId)) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const rating = Number(body?.rating);
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      return NextResponse.json(
        { message: "Rating must be between 1 and 5" },
        { status: 400 }
      );
    }

    await pool.query(
      `INSERT INTO movie_ratings (movie_id, user_id, rating, created_at, updated_at)
       VALUES ($1, $2, $3, NOW(), NOW())
       ON CONFLICT (movie_id, user_id)
       DO UPDATE SET rating = EXCLUDED.rating, updated_at = NOW()`,
      [movieId, userId, Math.round(rating)]
    );

    return NextResponse.json({ success: true });
  } catch (e) {
    console.error("POST /movies/:id/rating:", e);
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}
