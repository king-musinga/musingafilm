import { NextRequest, NextResponse } from "next/server";
import { pool } from "../../../../connection.js";
import { authRequired } from "../../../../middleware/auth";
import { ensureDbInit } from "../../../../lib/ensureDbInit";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const authError = authRequired(request);
  if (authError) return authError;

  try {
    await ensureDbInit();
    const url = new URL(request.url);
    const limitParam = url.searchParams.get("limit");
    const pageParam = url.searchParams.get("page");
    const search = String(url.searchParams.get("search") || "").trim();

    const isPaginated = !!(limitParam || pageParam || search);
    if (!isPaginated) {
      // Legacy admin dashboard expects a plain array
      const result = await pool.query(
        `SELECT
          id,
          title,
          category,
          release_year AS year,
          rating,
          poster_url AS posterUrl,
          video_url AS videoUrl,
          trailer_url AS trailerUrl,
          video_type AS videoType,
          season,
          description,
          language,
          country,
          duration,
          created_at
        FROM movies
        ORDER BY id DESC`
      );
      return NextResponse.json((result as any)?.rows || []);
    }

    const limit = Math.min(Number(limitParam) || 10, 100);
    const page = Math.max(Number(pageParam) || 1, 1);
    const offset = (page - 1) * limit;

    const params: any[] = [];
    let where = "";
    if (search) {
      where = "WHERE title ILIKE $1";
      params.push(`%${search}%`);
    }

    const totalRes = await pool.query(`SELECT COUNT(*)::int AS total FROM movies ${where}`, params);
    const total = Number((totalRes as any)?.rows?.[0]?.total ?? 0);

    const itemsRes = await pool.query(
      `
      SELECT
        id,
        title,
        category,
        release_year AS year,
        rating,
        poster_url AS posterUrl,
        video_url AS videoUrl,
        trailer_url AS trailerUrl,
        video_type AS videoType,
        season,
        description,
        language,
        country,
        duration,
        created_at
      FROM movies
      ${where}
      ORDER BY id DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
      `,
      [...params, limit, offset]
    );

    return NextResponse.json({ items: (itemsRes as any)?.rows || [], total, page, limit });
  } catch (e) {
    console.error("GET /admin/movies:", e);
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

export async function POST(request: NextRequest) {
  const authError = authRequired(request);
  if (authError) return authError;

  try {
    await ensureDbInit();
    const formData = await request.formData();
    const title = formData.get("title") as string;
    const category = formData.get("category") as string;
    const year = formData.get("year") as string;
    const rating = formData.get("rating") as string;
    const posterUrl = formData.get("posterUrl") as string;
    const videoUrl = formData.get("videoUrl") as string;
    const trailerUrl = formData.get("trailerUrl") as string;
    const season = formData.get("season") as string;
    const videoType = formData.get("videoType") as string;
    const description = formData.get("description") as string;
    const language = formData.get("language") as string;
    const country = formData.get("country") as string;
    const duration = formData.get("duration") as string;

    const thumbnailFile = formData.get("thumbnail") as File;
    const videoFile = formData.get("video") as File;

    let thumbnailUrl = posterUrl || "";
    let videoFileUrl = videoUrl || "";
    let trailerFileUrl = trailerUrl || "";

    const desiredVideoType = String(videoType || "embed").toLowerCase();
    let finalVideoType: "embed" | "local" = desiredVideoType === "local" ? "local" : "embed";

    if (thumbnailFile) {
      const bytes = await thumbnailFile.arrayBuffer();
      const buffer = Buffer.from(bytes);
      const safeName = thumbnailFile.name.replace(/[^a-zA-Z0-9.\-_]/g, "_");
      const unique = Date.now() + "-" + Math.round(Math.random() * 1e9);
      const filename = unique + "-" + safeName;
      const fs = await import("fs");
      const path = await import("path");
      const uploadsDir = path.join(process.cwd(), "uploads");
      if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
      fs.writeFileSync(path.join(uploadsDir, filename), buffer);
      thumbnailUrl = `/uploads/${filename}`;
    }

    if (finalVideoType === "local") {
      if (!videoFile) {
        return NextResponse.json(
          { message: "Video file is required for local uploads" },
          { status: 400 }
        );
      }

      const bytes = await videoFile.arrayBuffer();
      const buffer = Buffer.from(bytes);
      const safeName = videoFile.name.replace(/[^a-zA-Z0-9.\-_]/g, "_");
      const unique = Date.now() + "-" + Math.round(Math.random() * 1e9);
      const filename = unique + "-" + safeName;

      const fs = await import("fs");
      const path = await import("path");
      const uploadsDir = path.join(process.cwd(), "uploads");
      if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true });
      fs.writeFileSync(path.join(uploadsDir, filename), buffer);

      videoFileUrl = `/uploads/${filename}`;
    }

    if (!title || !category || !year) {
      return NextResponse.json(
        { message: "Title, category, and year are required" },
        { status: 400 }
      );
    }

    if (category === "Season" && !season) {
      return NextResponse.json(
        { message: "Season number is required for TV Series" },
        { status: 400 }
      );
    }

    let finalVideoUrl = videoFileUrl;

    if (finalVideoType === "embed") {
      const { isShortLink, resolveShortUrl, validateVideoUrl } = await import(
        "../../../../utils/videoUtils.js"
      );
      if (!videoUrl || String(videoUrl).trim() === "") {
        return NextResponse.json(
          { message: "Video link is required" },
          { status: 400 }
        );
      }

      let candidateUrl = String(videoUrl).trim();
      if (isShortLink(candidateUrl)) {
        try {
          candidateUrl = await resolveShortUrl(candidateUrl);
        } catch {
          // If the resolver fails, we still validate/save the original.
        }
      }

      let resolvedDirect: string | null = null;

      // Try to resolve to a direct media URL (mp4/m3u8). If it fails, fallback to validated embed URL.
      try {
        const base = new URL(request.url);
        const res = await fetch(`${base.origin}/api/resolve-url`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: candidateUrl }),
        });
        const data: any = await res.json().catch(() => null);
        if (res.ok && data?.success && typeof data?.directMediaUrl === "string" && data.directMediaUrl.trim() !== "") {
          resolvedDirect = data.directMediaUrl.trim();
        }
      } catch {
        // keep fallback behavior
      }

      if (resolvedDirect) {
        finalVideoUrl = resolvedDirect;
      } else {
        const validation = validateVideoUrl(candidateUrl);
        if (!validation.isValid) {
          return NextResponse.json({ message: validation.error }, { status: 400 });
        }
        if (!validation.embedUrl || String(validation.embedUrl).trim() === "") {
          return NextResponse.json(
            { message: "Invalid video link" },
            { status: 400 }
          );
        }
        finalVideoUrl = String(validation.embedUrl);
      }
    }

    const insertRes = await pool.query(
      `INSERT INTO movies (
        title,
        category,
        release_year,
        rating,
        poster_url,
        video_url,
        trailer_url,
        video_type,
        season,
        description,
        language,
        country,
        duration,
        created_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,NOW())
      RETURNING id`,
      [
        title,
        category,
        Number(year),
        Number(rating || 0),
        thumbnailUrl,
        finalVideoUrl,
        trailerFileUrl || null,
        finalVideoType,
        season ? Number(season) : null,
        description || null,
        language || "en",
        country || null,
        duration ? Number(duration) : null,
      ]
    );
    const movieId = Number((insertRes as any)?.rows?.[0]?.id);

    const movieRes = await pool.query(
      `SELECT
        id,
        title,
        category,
        release_year AS year,
        rating,
        poster_url AS posterUrl,
        video_url AS videoUrl,
        trailer_url AS trailerUrl,
        video_type AS videoType,
        season,
        description,
        language,
        country,
        duration,
        created_at
      FROM movies WHERE id = $1`,
      [movieId]
    );
    const createdMovie = (movieRes as any)?.rows?.[0];

    try {
      await pool.query(
        `INSERT INTO notifications (title, message, type, is_read, created_at)
         VALUES ($1, $2, 'success', false, NOW())`,
        ["New movie added", `"${String(createdMovie?.title || title)}" was uploaded by admin.`]
      );
    } catch (notifyErr) {
      console.error("Failed to create notification for new movie:", notifyErr);
    }

    return NextResponse.json(createdMovie);
  } catch (e) {
    console.error("POST /admin/movies:", e);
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
