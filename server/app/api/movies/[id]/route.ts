import { NextRequest, NextResponse } from "next/server";
import { pool } from "../../../../connection.js";
import { ensureDbInit } from "../../../../lib/ensureDbInit";

export async function GET(_request: NextRequest, { params }: { params: { id: string } }) {
  try {
    await ensureDbInit();

    const { id } = params;

    const movieId = Number(id);
    if (!movieId || Number.isNaN(movieId)) {
      return NextResponse.json({ message: "Invalid movie ID" }, { status: 400 });
    }

    const result = await pool.query(
      `SELECT
        id,
        title,
        category,
        description,
        language,
        country,
        release_year AS "year",
        rating,
        duration,
        poster_url AS "posterUrl",
        video_url AS "videoUrl",
        trailer_url AS "trailerUrl",
        video_type AS "videoType",
        season,
        director,
        cast_members AS "cast",
        backdrop,
        created_at
      FROM movies
      WHERE id = $1
      LIMIT 1`,
      [movieId]
    );
    const rows = (result as any)?.rows || [];

    if (!rows || (rows as any[]).length === 0) {
      return NextResponse.json({ message: "Movie not found" }, { status: 404 });
    }

    return NextResponse.json((rows as any[])[0]);
  } catch (e) {
    console.error("GET /movies/:id:", e);
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}
