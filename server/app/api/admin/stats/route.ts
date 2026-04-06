import { NextRequest, NextResponse } from "next/server";
import { pool } from "../../../../connection.js";
import { authRequired } from "../../../../middleware/auth";
import { ensureDbInit } from "../../../../lib/ensureDbInit";

export async function GET(request: NextRequest) {
  const authError = authRequired(request);
  if (authError) return authError;

  try {
    await ensureDbInit();

    const usersRes = await pool.query("SELECT COUNT(*)::int AS users FROM users");
    const users = Number((usersRes as any)?.rows?.[0]?.users ?? 0);

    const moviesRes = await pool.query("SELECT COUNT(*)::int AS movies FROM movies");
    const movies = Number((moviesRes as any)?.rows?.[0]?.movies ?? 0);

    let views24h = 0;
    try {
      const viewsRes = await pool.query(
        "SELECT COUNT(*)::int AS views24h FROM movie_views WHERE created_at >= NOW() - INTERVAL '1 day'"
      );
      views24h = Number((viewsRes as any)?.rows?.[0]?.views24h ?? 0);
    } catch {
      views24h = 0;
    }

    let revenue30d = 0;
    try {
      const revenueRes = await pool.query(
        "SELECT COALESCE(SUM(amount),0)::numeric AS revenue30d FROM payments WHERE created_at >= NOW() - INTERVAL '30 day'"
      );
      revenue30d = Number((revenueRes as any)?.rows?.[0]?.revenue30d ?? 0);
    } catch {
      revenue30d = 0;
    }

    return NextResponse.json({ users, movies, views24h, revenue30d });
  } catch (e) {
    console.error("GET /admin/stats:", e);
    return NextResponse.json(
      {
        message: "Server error",
        details:
          process.env.NODE_ENV !== "production" ? String((e as any)?.message || e) : undefined,
      },
      { status: 500 }
    );
  }
}
