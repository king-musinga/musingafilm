import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

function thumbnailsFilePath() {
  return path.join(process.cwd(), "custom-thumbnails.json");
}

function ensureFile() {
  const p = thumbnailsFilePath();
  if (!fs.existsSync(p)) {
    fs.writeFileSync(p, "{}", "utf8");
  }
  return p;
}

export async function GET(_request: NextRequest, { params }: { params: { movieId: string } }) {
  try {
    const p = ensureFile();
    const data = fs.readFileSync(p, "utf8");
    const thumbnails = JSON.parse(data);
    const thumbnail = thumbnails[params.movieId];

    if (thumbnail) {
      return NextResponse.json({ thumbnail });
    }

    return NextResponse.json({ error: "Thumbnail not found" }, { status: 404 });
  } catch (e) {
    console.error("GET /api/thumbnails/:movieId:", e);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function POST(request: NextRequest, { params }: { params: { movieId: string } }) {
  try {
    const body = await request.json().catch(() => null);
    const imageUrl = String(body?.imageUrl || "").trim();

    if (!imageUrl) {
      return NextResponse.json({ error: "Image URL is required" }, { status: 400 });
    }

    const p = ensureFile();
    const data = fs.readFileSync(p, "utf8");
    const thumbnails = JSON.parse(data);

    thumbnails[params.movieId] = imageUrl;
    fs.writeFileSync(p, JSON.stringify(thumbnails, null, 2));

    return NextResponse.json({ success: true, movieId: params.movieId, imageUrl });
  } catch (e) {
    console.error("POST /api/thumbnails/:movieId:", e);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: { movieId: string } }) {
  try {
    const p = ensureFile();
    const data = fs.readFileSync(p, "utf8");
    const thumbnails = JSON.parse(data);

    if (thumbnails[params.movieId]) {
      delete thumbnails[params.movieId];
      fs.writeFileSync(p, JSON.stringify(thumbnails, null, 2));
      return NextResponse.json({ success: true, movieId: params.movieId });
    }

    return NextResponse.json({ error: "Thumbnail not found" }, { status: 404 });
  } catch (e) {
    console.error("DELETE /api/thumbnails/:movieId:", e);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
