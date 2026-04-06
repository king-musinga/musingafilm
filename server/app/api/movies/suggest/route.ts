import { NextRequest, NextResponse } from "next/server";

import { pool } from "../../../../connection.js";
import { ensureDbInit } from "../../../../lib/ensureDbInit";

export async function GET(request: NextRequest) {
  try {
    await ensureDbInit();

    const { searchParams } = new URL(request.url);
    const raw = String(searchParams.get("q") || "").trim();
    if (!raw) return NextResponse.json([]);

    const terms = raw
      .split(" ")
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 5);

    if (terms.length === 0) return NextResponse.json([]);

    const where = terms
      .map((_, i) => `LOWER(title) LIKE $${i + 1}`)
      .join(" AND ");
    const params = terms.map((t) => `%${t.toLowerCase()}%`);

    const result = await pool.query(
      `SELECT id, title, release_year AS year
       FROM movies
       WHERE ${where}
       ORDER BY created_at DESC
       LIMIT 7`,
      params
    );

    return NextResponse.json((result as any)?.rows || []);
  } catch (e) {
    console.error("GET /api/movies/suggest:", e);
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}
