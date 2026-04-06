import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/connection";

export async function GET() {
  try {
    const result = await pool.query(
      `SELECT
         w.id AS watchlist_id,
         w.user_id,
         w.movie_id,
         w.created_at AS added_at,
         m.id,
         m.title,
         m.category,
         m.description,
         m.language,
         m.country,
         m.release_year AS year,
         m.rating,
         m.duration,
         m.poster_url AS posterUrl,
         m.video_url AS videoUrl,
         m.trailer_url AS trailerUrl,
         m.video_type AS videoType,
         m.season,
         m.director,
         m.cast_members AS cast,
         m.backdrop,
         m.created_at
       FROM watchlist w
       JOIN movies m ON w.movie_id = m.id
       ORDER BY w.created_at DESC`
    );
    return NextResponse.json((result as any)?.rows || []);
  } catch (err: any) {
    console.error("GET /watchlist error:", err);
    return NextResponse.json({ success: false, error: err?.message || "Failed to fetch watchlist" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { movie_id } = body;
    if (!movie_id) {
      return NextResponse.json({ success: false, error: "movie_id is required" }, { status: 400 });
    }

    const result = await pool.query(
      `INSERT INTO watchlist (user_id, movie_id)
       VALUES (1, $1)  -- TODO: replace with actual authenticated user id
       RETURNING id, created_at`,
      [Number(movie_id)]
    );
    return NextResponse.json({ success: true, watchlist: (result as any)?.rows?.[0] });
  } catch (err: any) {
    console.error("POST /watchlist error:", err);
    return NextResponse.json({ success: false, error: err?.message || "Failed to add to watchlist" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const url = new URL(req.url);
    const movie_id = url.searchParams.get("movie_id");
    if (!movie_id) {
      return NextResponse.json({ success: false, error: "movie_id query param is required" }, { status: 400 });
    }

    const result = await pool.query(
      `DELETE FROM watchlist WHERE user_id = 1 AND movie_id = $1 RETURNING id`,
      [Number(movie_id)]
    );
    const deleted = (result as any)?.rows?.[0];
    if (!deleted) {
      return NextResponse.json({ success: false, error: "Movie not found in watchlist" }, { status: 404 });
    }
    return NextResponse.json({ success: true, deleted });
  } catch (err: any) {
    console.error("DELETE /watchlist error:", err);
    return NextResponse.json({ success: false, error: err?.message || "Failed to remove from watchlist" }, { status: 500 });
  }
}
