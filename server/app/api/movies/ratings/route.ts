import { NextRequest, NextResponse } from "next/server";
import { pool } from "../../../../connection.js";
import { ensureDbInit } from "../../../../lib/ensureDbInit";

// GET /api/movies/ratings?ids=1,2,3 — { [movieId]: { avg, count } }
export async function GET(request: NextRequest) {
  try {
    await ensureDbInit();
    const rawIds = request.nextUrl.searchParams.get("ids") || "";
    const trimmed = String(rawIds).trim();
    if (!trimmed) return NextResponse.json({});

    const ids = trimmed
      .split(",")
      .map((v) => Number(String(v).trim()))
      .filter((n) => Number.isFinite(n) && n > 0);

    if (ids.length === 0) return NextResponse.json({});

    const placeholders = ids.map((_, i) => `$${i + 1}`).join(",");
    const result = await pool.query(
      `SELECT
         movie_id,
         ROUND(AVG(rating), 1) AS avg_rating,
         COUNT(*)::int AS rating_count
       FROM movie_ratings
       WHERE movie_id IN (${placeholders})
       GROUP BY movie_id`,
      ids
    );

    const rows = (result as any)?.rows || [];
    const out: Record<string, { avg: number; count: number }> = Object.create(null);
    for (const r of rows) {
      out[String(r.movie_id)] = {
        avg: r.avg_rating !== null ? Number(r.avg_rating) : 0,
        count: Number(r.rating_count || 0),
      };
    }
    return NextResponse.json(out);
  } catch (e) {
    console.error("GET /movies/ratings:", e);
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}
