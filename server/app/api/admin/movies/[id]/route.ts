import { NextRequest, NextResponse } from "next/server";
import { pool } from "../../../../../connection.js";
import { authRequired } from "../../../../../middleware/auth";

import fs from "fs";
import path from "path";
import { ensureDbInit } from "../../../../../lib/ensureDbInit";

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  const authError = authRequired(request);
  if (authError) return authError;

  try {
    await ensureDbInit();
    const movieId = Number(params.id);
    if (!movieId || isNaN(movieId)) {
      return NextResponse.json({ message: "Invalid movie ID" }, { status: 400 });
    }

    const rowsRes = await pool.query("SELECT poster_url, video_url FROM movies WHERE id = $1", [movieId]);
    const rows = (rowsRes as any)?.rows || [];
    const delRes = await pool.query("DELETE FROM movies WHERE id = $1", [movieId]);
    if (((delRes as any)?.rowCount || 0) === 0) {
      return NextResponse.json({ message: "Movie not found" }, { status: 404 });
    }

    try {
      const toDelete: string[] = [];
      if (rows && (rows as any[])[0]) {
        for (const key of ["poster_url", "video_url"]) {
          const val = (rows as any[])[0][key];
          if (typeof val === "string" && val.startsWith("/uploads/")) {
            toDelete.push(path.join(process.cwd(), val.replace(/^\/+/, "")));
          }
        }
      }
      for (const p of toDelete) {
        fs.unlink(p, () => {});
      }
    } catch (_) {}

    return NextResponse.json({ success: true, message: "Movie deleted successfully" });
  } catch (e) {
    console.error("DELETE /admin/movies:", e);
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest, { params }: { params: { id: string } }) {
  const authError = authRequired(request);
  if (authError) return authError;

  try {
    await ensureDbInit();

    const movieId = Number(params.id);
    if (!movieId || isNaN(movieId)) {
      return NextResponse.json({ message: "Invalid movie ID" }, { status: 400 });
    }

    const body = await request.json().catch(() => null);
    const deleteLocal = body?.deleteLocal;

    const existingRes = await pool.query(
      "SELECT video_url, poster_url FROM movies WHERE id = $1",
      [movieId]
    );
    const existingRows = (existingRes as any)?.rows || [];
    if (!existingRows || (existingRows as any[]).length === 0) {
      return NextResponse.json({ message: "Movie not found" }, { status: 404 });
    }

    const oldVideoUrl = (existingRows as any[])[0].video_url;

    const updates: string[] = [];
    const values: any[] = [];

    const setIfProvided = (col: string, v: any) => {
      if (v === undefined) return;
      updates.push(`${col} = $${values.length + 1}`);
      values.push(v);
    };

    if (typeof body?.title === "string") setIfProvided("title", body.title.trim());
    if (typeof body?.category === "string") setIfProvided("category", body.category.trim());

    if (body?.year !== undefined) {
      const y = Number(body.year);
      if (!Number.isFinite(y) || y < 1900 || y > new Date().getFullYear() + 10) {
        return NextResponse.json({ message: "Invalid year" }, { status: 400 });
      }
      setIfProvided("release_year", y);
    }

    if (body?.rating !== undefined) {
      const r = Number(body.rating);
      if (!Number.isFinite(r) || r < 0 || r > 10) {
        return NextResponse.json({ message: "Invalid rating" }, { status: 400 });
      }
      setIfProvided("rating", r);
    }

    if (typeof body?.posterUrl === "string") setIfProvided("poster_url", body.posterUrl.trim());

    if (body?.trailerUrl !== undefined) {
      const t = body.trailerUrl === null ? null : String(body.trailerUrl).trim();
      setIfProvided("trailer_url", t || null);
    }

    if (body?.season !== undefined) {
      const s = body.season === null ? null : Number(body.season);
      if (s !== null && (!Number.isFinite(s) || s < 0)) {
        return NextResponse.json({ message: "Invalid season" }, { status: 400 });
      }
      setIfProvided("season", s);
    }

    if (body?.description !== undefined) {
      const d = body.description === null ? null : String(body.description);
      setIfProvided("description", d);
    }
    if (typeof body?.language === "string") setIfProvided("language", body.language.trim());
    if (body?.country !== undefined) {
      const c = body.country === null ? null : String(body.country).trim();
      setIfProvided("country", c);
    }
    if (body?.duration !== undefined) {
      const dur = body.duration === null ? null : Number(body.duration);
      if (dur !== null && (!Number.isFinite(dur) || dur < 0)) {
        return NextResponse.json({ message: "Invalid duration" }, { status: 400 });
      }
      setIfProvided("duration", dur);
    }

    if (body?.videoUrl !== undefined || body?.videoType !== undefined) {
      const videoType = body?.videoType;
      let videoUrl = body?.videoUrl;
      const urlTrimmed = typeof videoUrl === "string" ? videoUrl.trim() : "";
      // Poster-only (or other) updates from older clients may send videoUrl: "" with videoType omitted — do not treat as a video update.
      if (
        urlTrimmed === "" &&
        (videoType === undefined || videoType === null)
      ) {
        /* skip video block */
      } else if (!videoUrl || typeof videoUrl !== "string" || urlTrimmed === "") {
        return NextResponse.json({ message: "videoUrl is required" }, { status: 400 });
      } else {
        videoUrl = urlTrimmed;

      // Default to embed unless explicitly local.
      if (videoType === "local") {
        const v = videoUrl.trim();
        if (!v.startsWith("/uploads/")) {
          return NextResponse.json({ message: "Local videoUrl must start with /uploads/" }, { status: 400 });
        }
        setIfProvided("video_type", "local");
        setIfProvided("video_url", v);
      } else {
        const { validateVideoUrl } = await import("../../../../../utils/videoUtils.js");

        const candidateUrl = String(videoUrl).trim();
        let finalUrl: string | null = null;

        try {
          const base = new URL(request.url);
          const res = await fetch(`${base.origin}/api/resolve-url`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ url: candidateUrl }),
          });
          const data: any = await res.json().catch(() => null);
          if (res.ok && data?.success && typeof data?.directMediaUrl === "string" && data.directMediaUrl.trim() !== "") {
            finalUrl = data.directMediaUrl.trim();
          }
        } catch {
          // keep fallback behavior
        }

        if (!finalUrl) {
          const validation = validateVideoUrl(candidateUrl);
          if (!validation.isValid) {
            return NextResponse.json({ message: validation.error }, { status: 400 });
          }
          finalUrl = validation.embedUrl ? String(validation.embedUrl) : null;
        }

        setIfProvided("video_type", "embed");
        setIfProvided("video_url", finalUrl);
      }

      if (
        deleteLocal === true &&
        typeof oldVideoUrl === "string" &&
        oldVideoUrl.startsWith("/uploads/") &&
        !(String(videoUrl).trim().startsWith("/uploads/"))
      ) {
        const abs = path.join(process.cwd(), oldVideoUrl.replace(/^\/+/, ""));
        fs.unlink(abs, () => {});
      }
      }
    }

    if (updates.length === 0) {
      return NextResponse.json({ message: "No changes provided" }, { status: 400 });
    }

    values.push(movieId);
    await pool.query(`UPDATE movies SET ${updates.join(", ")} WHERE id = $${values.length}`, values);

    const moviesRes = await pool.query(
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

    return NextResponse.json((moviesRes as any)?.rows?.[0]);
  } catch (e) {
    console.error("PUT /admin/movies/:id:", e);
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}
