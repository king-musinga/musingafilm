import { NextRequest, NextResponse } from "next/server";
import { authRequired } from "../../../../middleware/auth";
import { pool } from "../../../../connection.js";
import { ensureDbInit } from "../../../../lib/ensureDbInit";

export async function GET(request: NextRequest) {
  const authError = authRequired(request);
  if (authError) return authError;

  try {
    await ensureDbInit();

    // 1) Top movies by actual views (fallback to 0 if movie_views missing)
    let moviesResult;
    try {
      moviesResult = await pool.query(
        `SELECT m.title, COUNT(v.id)::int AS views
         FROM movies m
         LEFT JOIN movie_views v ON v.movie_id = m.id
         GROUP BY m.id, m.title
         ORDER BY COUNT(v.id) DESC, m.id DESC
         LIMIT 10`
      );
    } catch (e) {
      console.warn("Top movies query failed:", e);
      moviesResult = await pool.query(
        `SELECT title, 0 AS views FROM movies ORDER BY id DESC LIMIT 10`
      );
    }

    // 2) New users per day for last 14 days (fallback to zeros if users table missing)
    let activityResult;
    try {
      activityResult = await pool.query(
        `SELECT
           d::date AS date,
           COALESCE(COUNT(u.id), 0)::int AS users
         FROM generate_series(
           CURRENT_DATE - INTERVAL '13 days',
           CURRENT_DATE,
           INTERVAL '1 day'
         ) AS d
         LEFT JOIN users u ON u.created_at::date = d::date
         GROUP BY d::date
         ORDER BY date DESC`
      );
    } catch (e) {
      console.warn("Activity query failed:", e);
      activityResult = await pool.query(
        `SELECT
           CURRENT_DATE - INTERVAL '1 day' * generate_series(0, 13) AS date,
           0 AS users
         ORDER BY date DESC`
      );
    }

    // 3) Downloads by category for last 6 months (fallback to zeros)
    let downloadResult;
    try {
      downloadResult = await pool.query(
        `SELECT
           TO_CHAR(month, 'YYYY-MM') AS month,
           COALESCE(SUM(CASE WHEN LOWER(m.category) = 'action' THEN cnt ELSE 0 END), 0)::int AS action,
           COALESCE(SUM(CASE WHEN LOWER(m.category) = 'drama' THEN cnt ELSE 0 END), 0)::int AS drama,
           COALESCE(SUM(CASE WHEN LOWER(m.category) = 'comedy' THEN cnt ELSE 0 END), 0)::int AS comedy
         FROM (
           SELECT
             DATE_TRUNC('month', v.created_at) AS month,
             m.category,
             COUNT(v.id)::int AS cnt
           FROM movie_views v
           JOIN movies m ON m.id = v.movie_id
           WHERE v.created_at >= DATE_TRUNC('month', CURRENT_DATE - INTERVAL '5 months')
           GROUP BY month, m.category
         ) AS sub
         GROUP BY month
         ORDER BY month DESC`
      );
    } catch (e) {
      console.warn("Download trends query failed:", e);
      downloadResult = await pool.query(
        `SELECT
           TO_CHAR(DATE_TRUNC('month', CURRENT_DATE - INTERVAL '1 month' * generate_series(0, 5)), 'YYYY-MM') AS month,
           0 AS action,
           0 AS drama,
           0 AS comedy
         ORDER BY month DESC`
      );
    }

    // 4) User demographics (fallback to zeros)
    let demographicsResult;
    try {
      demographicsResult = await pool.query(
        `SELECT
           CASE
             WHEN created_at >= CURRENT_DATE - INTERVAL '6 years' THEN '18-24'
             WHEN created_at >= CURRENT_DATE - INTERVAL '11 years' THEN '25-34'
             WHEN created_at >= CURRENT_DATE - INTERVAL '21 years' THEN '35-44'
             WHEN created_at >= CURRENT_DATE - INTERVAL '31 years' THEN '45-54'
             ELSE '55+'
           END AS name,
           COUNT(*)::int AS value
         FROM users
         GROUP BY name
         ORDER BY
           CASE name
             WHEN '18-24' THEN 1
             WHEN '25-34' THEN 2
             WHEN '35-44' THEN 3
             WHEN '45-54' THEN 4
             WHEN '55+' THEN 5
           END`
      );
    } catch (e) {
      console.warn("Demographics query failed:", e);
      demographicsResult = await pool.query(
        `SELECT
           unnest(ARRAY['18-24', '25-34', '35-44', '45-54', '55+']) AS name,
           0 AS value`
      );
    }

    // 5) Totals for rate calculations (fallback to 0)
    let totalUsers = 0;
    let totalViews = 0;
    let avgRating = 0;
    try {
      const totalUsersRes = await pool.query(`SELECT COUNT(*)::int AS cnt FROM users`);
      totalUsers = Number((totalUsersRes.rows[0] as any)?.cnt ?? 0);
    } catch (e) {
      console.warn("Total users query failed:", e);
    }
    try {
      const totalViewsRes = await pool.query(`SELECT COUNT(*)::int AS cnt FROM movie_views`);
      totalViews = Number((totalViewsRes.rows[0] as any)?.cnt ?? 0);
    } catch (e) {
      console.warn("Total views query failed:", e);
    }
    try {
      const avgRatingRes = await pool.query(`SELECT ROUND(AVG(rating), 1)::numeric AS avg FROM movie_ratings`);
      avgRating = Number((avgRatingRes.rows[0] as any)?.avg ?? 0);
    } catch (e) {
      console.warn("Avg rating query failed:", e);
    }

    const topMovies = (moviesResult.rows || []).map((r: Record<string, unknown>) => ({
      title: r.title,
      views: Number((r as { views?: unknown }).views ?? 0),
    }));

    return NextResponse.json({
      activity: activityResult.rows,
      topMovies,
      downloadTrends: downloadResult.rows,
      demographics: demographicsResult.rows,
      totalUsers,
      totalViews,
      avgRating,
    });
  } catch (e) {
    console.error("GET /admin/analytics:", e);
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}
