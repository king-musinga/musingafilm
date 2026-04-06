import { NextRequest, NextResponse } from "next/server";
import { pool } from "../../../../connection.js";
import { ensureDbInit } from "../../../../lib/ensureDbInit";

export async function GET(_request: NextRequest) {
  try {
    await ensureDbInit();

    let result;
    try {
      result = await pool.query(
        `SELECT m.title, COUNT(v.id)::int AS views
         FROM movies m
         LEFT JOIN movie_views v ON v.movie_id = m.id
         GROUP BY m.id, m.title
         ORDER BY COUNT(v.id) DESC, m.id DESC
         LIMIT 10`
      );
    } catch {
      result = await pool.query(
        `SELECT title, 0 AS views FROM movies ORDER BY id DESC LIMIT 10`
      );
    }

    return NextResponse.json({
      success: true,
      topMovies: result.rows.map((r: { title?: string; views?: unknown }) => ({
        title: r.title,
        views: Number(r.views ?? 0),
      })),
      message: `Found ${result.rows.length} movies`,
    });
  } catch (e) {
    console.error("GET /admin/analytics-test:", e);
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}
