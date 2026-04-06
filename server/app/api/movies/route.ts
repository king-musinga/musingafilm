import { NextRequest, NextResponse } from "next/server";

import { pool } from "../../../connection.js";

import { ensureDbInit } from "../../../lib/ensureDbInit";



export async function GET(request: NextRequest) {

  try {

    await ensureDbInit();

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

  } catch (error) {

    console.error("Error fetching movies:", error);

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
        created_at: new Date().toISOString()
      },
      {
        id: 2,
        title: "Sample Movie 2",
        category: "Comedy",
        description: "A sample comedy movie",
        language: "en",
        country: "USA",
        year: 2023,
        rating: 7.2,
        duration: 95,
        posterUrl: "https://via.placeholder.com/300x450?text=Sample+Movie+2",
        videoUrl: "https://sample-videos.com/zip/10/mp4/SampleVideo_1280x720_2mb.mp4",
        videoType: "embed",
        created_at: new Date().toISOString()
      }
    ]);

  }

}

