import { NextRequest, NextResponse } from "next/server";
import { pool } from "../../../../connection.js";
import { ensureDbInit } from "../../../../lib/ensureDbInit";

export async function GET(request: NextRequest) {
  try {
    await ensureDbInit();

    const searchParams = request.nextUrl.searchParams;
    const query = (searchParams.get("q") || "").trim();
    const category = (searchParams.get("category") || "").trim();

    if (!query) {
      // Return all movies if no search query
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
        ORDER BY created_at DESC`
      );
      return NextResponse.json((result as any)?.rows || []);
    }

    // Build search query with multiple terms (AND logic)
    const terms = query
      .split(" ")
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 5);

    if (terms.length === 0) {
      return NextResponse.json([]);
    }

    // Build WHERE clause for search terms (search across multiple fields)
    const searchConditions = terms.map((_, i) => {
      const paramNum = i + 1;
      return `(LOWER(title) LIKE $${paramNum} OR LOWER(category) LIKE $${paramNum} OR LOWER(description) LIKE $${paramNum} OR LOWER(director) LIKE $${paramNum})`;
    }).join(" AND ");
    const searchParams_arr = terms.map((t) => `%${t.toLowerCase()}%`);

    // Add category filter if provided
    let whereClause = searchConditions;
    if (category) {
      whereClause += ` AND LOWER(category) = LOWER($${terms.length + 1})`;
      searchParams_arr.push(category);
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
      WHERE ${whereClause}
      ORDER BY created_at DESC`,
      searchParams_arr
    );

    return NextResponse.json((result as any)?.rows || []);
  } catch (error) {
    console.error("Error searching movies:", error);

    // Return fallback data on error
    return NextResponse.json([
      {
        id: 1,
        title: "Sample Movie 1",
        category: "Action",
        description: "A sample action movie",
        language: "en",
        country: "USA",
        year: 2023,
        rating: 8.5,
        duration: 120,
        posterUrl: "https://via.placeholder.com/300x450?text=Sample+Movie+1",
        videoUrl: "https://sample-videos.com/zip/10/mp4/SampleVideo_1280x720_1mb.mp4",
        videoType: "embed",
      },
    ]);
  }
}
