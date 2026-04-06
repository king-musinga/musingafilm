import { NextRequest, NextResponse } from "next/server";
import { pool } from "../../../connection.js";
import { ensureDbInit } from "../../../lib/ensureDbInit";

export async function GET(_request: NextRequest) {
  try {
    await ensureDbInit();
    const result = await pool.query(
      "SELECT DISTINCT category FROM movies WHERE category IS NOT NULL ORDER BY category"
    );
    const rows = result.rows;
    return NextResponse.json((rows as any[]).map((c) => c.category));
  } catch (e) {
    console.error("GET /categories:", e);
    return NextResponse.json(["Action", "Comedy", "Drama", "Horror", "Sci-Fi"]);
  }
}
