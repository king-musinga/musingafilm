import { NextRequest, NextResponse } from "next/server";
import { pool } from "../../../../../connection.js";
import { ensureDbInit } from "../../../../../lib/ensureDbInit";
import { authRequired } from "../../../../../middleware/auth";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const authError = authRequired(request);
  if (authError) return authError;

  try {
    await ensureDbInit();

    const moviesRes = await pool.query(
      "SELECT COUNT(*)::int AS totalMovies FROM movies"
    );
    const totalMovies = Number((moviesRes as any)?.rows?.[0]?.totalmovies ?? (moviesRes as any)?.rows?.[0]?.totalMovies ?? 0);

    const usersRes = await pool.query(
      "SELECT COUNT(*)::int AS totalUsers FROM users"
    );
    const totalUsers = Number((usersRes as any)?.rows?.[0]?.totalusers ?? (usersRes as any)?.rows?.[0]?.totalUsers ?? 0);

    const recentRes = await pool.query(
      "SELECT COUNT(*)::int AS recentActivity FROM movies WHERE created_at >= NOW() - INTERVAL '1 day'"
    );
    const recentActivity = Number((recentRes as any)?.rows?.[0]?.recentactivity ?? (recentRes as any)?.rows?.[0]?.recentActivity ?? 0);

    let totalViews = 0;
    try {
      const viewsRes = await pool.query(
        "SELECT COUNT(*)::int AS totalViews FROM movie_views"
      );
      totalViews = Number((viewsRes as any)?.rows?.[0]?.totalviews ?? (viewsRes as any)?.rows?.[0]?.totalViews ?? 0);
    } catch {
      totalViews = 0;
    }

    return NextResponse.json({ totalMovies, totalViews, totalUsers, recentActivity });
  } catch (e) {
    console.error("GET /admin/dashboard/stats:", e);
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
