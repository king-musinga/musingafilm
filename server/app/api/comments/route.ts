import { NextRequest, NextResponse } from "next/server";
import { pool } from "../../../connection.js";
import { ensureDbInit } from "../../../lib/ensureDbInit";

// GET /api/comments?movieId=X
export async function GET(request: NextRequest) {
  try {
    await ensureDbInit();

    const { searchParams } = new URL(request.url);
    const movieId = searchParams.get("movieId");

    // Simple health check
    if (searchParams.get("health") === "true") {
      return NextResponse.json({ success: true, message: "Comments API is working" });
    }

    if (!movieId) {
      return NextResponse.json({ message: "movieId is required" }, { status: 400 });
    }

    const result = await pool.query(
      `SELECT
        id,
        movie_id AS movieId,
        username,
        text,
        created_at AS timestamp
      FROM comments
      WHERE movie_id = $1
      ORDER BY created_at DESC
      LIMIT 100`,
      [Number(movieId)]
    );

    return NextResponse.json({ success: true, comments: (result as any)?.rows || [] });
  } catch (e) {
    console.error("GET /api/comments:", e);
    return NextResponse.json({ success: false, message: "Server error", comments: [] }, { status: 500 });
  }
}

// POST /api/comments
export async function POST(request: NextRequest) {
  try {
    await ensureDbInit();

    const body = await request.json().catch(() => null);
    const { movieId, username, text } = body || {};

    if (!movieId || !username?.trim() || !text?.trim()) {
      return NextResponse.json(
        { success: false, message: "movieId, username, and text are required" },
        { status: 400 }
      );
    }

    const inserted = await pool.query(
      `INSERT INTO comments (movie_id, username, text)
       VALUES ($1, $2, $3)
       RETURNING
         id,
         movie_id AS "movieId",
         username,
         text,
         created_at AS timestamp`,
      [Number(movieId), username.trim(), text.trim()]
    );

    const newComment = (inserted as any)?.rows?.[0] || null;
    return NextResponse.json({ success: true, comment: newComment });
  } catch (e) {
    console.error("POST /api/comments:", e);
    return NextResponse.json({ success: false, message: "Server error" }, { status: 500 });
  }
}
