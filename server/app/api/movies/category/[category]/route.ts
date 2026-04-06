import { NextRequest, NextResponse } from "next/server";
import { pool } from "../../../../../connection.js";
import { ensureDbInit } from "../../../../../lib/ensureDbInit";

export async function GET(_request: NextRequest, { params }: { params: { category: string } }) {
  try {
    await ensureDbInit();

    const category = decodeURIComponent(params.category || "").trim();
    if (!category) {
      return NextResponse.json({ message: "Category is required" }, { status: 400 });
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
      WHERE category = $1
      ORDER BY created_at DESC`,
      [category]
    );

    return NextResponse.json((result as any)?.rows || []);
  } catch (e) {
    console.error("GET /movies/category/:category:", e);
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}
