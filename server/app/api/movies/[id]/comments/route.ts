import { NextRequest, NextResponse } from "next/server";
import { pool } from "../../../../../connection.js";
import { ensureDbInit } from "../../../../../lib/ensureDbInit";

export async function GET(_request: NextRequest, { params }: { params: { id: string } }) {
  try {
    await ensureDbInit();

    const movieId = Number(params.id);
    if (!movieId || Number.isNaN(movieId)) {
      return NextResponse.json({ message: "Invalid movie ID" }, { status: 400 });
    }

    const result = await pool.query(
      `SELECT
        id,
        movie_id AS "movieId",
        username,
        text,
        created_at
       FROM comments
       WHERE movie_id = $1
       ORDER BY created_at ASC`,
      [movieId]
    );

    return NextResponse.json((result as any)?.rows || []);
  } catch (e) {
    console.error("GET /movies/:id/comments:", e);
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    await ensureDbInit();

    const movieId = Number(params.id);
    if (!movieId || Number.isNaN(movieId)) {
      return NextResponse.json({ message: "Invalid movie ID" }, { status: 400 });
    }

    const body = await request.json().catch(() => null);
    const username = String(body?.username || "").trim();
    const text = String(body?.text || "").trim();

    if (!username || !text) {
      return NextResponse.json(
        { message: "username and text are required" },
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
         created_at`,
      [movieId, username, text]
    );

    return NextResponse.json((inserted as any)?.rows?.[0] || null);
  } catch (e) {
    console.error("POST /movies/:id/comments:", e);
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}
