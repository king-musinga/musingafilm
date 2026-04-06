import { NextRequest, NextResponse } from "next/server";
import { pool } from "../../../../../connection.js";
import { ensureDbInit } from "../../../../../lib/ensureDbInit";
import { getOptionalAuthUser } from "../../../../../middleware/auth";

/** POST /api/movies/:id/view — record a play/view for admin analytics (movie_views). */
export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    await ensureDbInit();
    const movieId = Number(params.id);
    if (!movieId || Number.isNaN(movieId)) {
      return NextResponse.json({ message: "Invalid movie id" }, { status: 400 });
    }

    const existsRes = await pool.query("SELECT 1 FROM movies WHERE id = $1 LIMIT 1", [movieId]);
    if (!(existsRes as any)?.rows?.length) {
      return NextResponse.json({ message: "Movie not found" }, { status: 404 });
    }

    const user = getOptionalAuthUser(request);
    const userId = user?.id ?? null;

    await pool.query(
      `INSERT INTO movie_views (movie_id, user_id, created_at) VALUES ($1, $2, NOW())`,
      [movieId, userId]
    );

    return NextResponse.json({ success: true });
  } catch (e) {
    console.error("POST /movies/:id/view:", e);
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}
