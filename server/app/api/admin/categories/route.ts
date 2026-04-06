import { NextRequest, NextResponse } from "next/server";
import { pool } from "../../../../connection.js";
import { ensureDbInit } from "../../../../lib/ensureDbInit";
import { authRequired } from "../../../../middleware/auth";

export async function GET(request: NextRequest) {
  const authError = authRequired(request);
  if (authError) return authError;

  try {
    await ensureDbInit();

    const result = await pool.query(
      `SELECT t.name, t.name AS id, t.count
       FROM (
         SELECT c.name AS name, COUNT(m.id) AS count
         FROM categories c
         LEFT JOIN movies m ON m.category = c.name
         GROUP BY c.name
         UNION ALL
         SELECT m.category AS name, COUNT(*) AS count
         FROM movies m
         WHERE m.category IS NOT NULL AND m.category != ''
           AND m.category NOT IN (SELECT name FROM categories)
         GROUP BY m.category
       ) t
       ORDER BY t.count DESC, t.name ASC`
    );
    const rows = (result as any)?.rows || [];

    return NextResponse.json(
      (rows as any[]).map((row) => ({
        id: String(row.id),
        name: String(row.name),
        count: Number(row.count) || 0,
      }))
    );
  } catch (e) {
    console.error("GET /admin/categories:", e);
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const authError = authRequired(request);
  if (authError) return authError;

  try {
    await ensureDbInit();
    const body = await request.json().catch(() => null);
    const name = String(body?.name || "").trim();

    if (!name) {
      return NextResponse.json({ message: "Name is required" }, { status: 400 });
    }
    if (name.length > 100) {
      return NextResponse.json({ message: "Name is too long" }, { status: 400 });
    }

    await pool.query("INSERT INTO categories (name) VALUES ($1) ON CONFLICT (name) DO NOTHING", [name]);
    return NextResponse.json({ success: true, category: { id: name, name } }, { status: 201 });
  } catch (e) {
    console.error("POST /admin/categories:", e);
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}
