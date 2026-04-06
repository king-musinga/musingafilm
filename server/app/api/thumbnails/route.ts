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

export async function GET(_request: NextRequest) {
  try {
    const p = ensureFile();
    const data = fs.readFileSync(p, "utf8");
    return NextResponse.json(JSON.parse(data));
  } catch (e) {
    console.error("GET /api/thumbnails:", e);
    return NextResponse.json({});
  }
}
