import { NextRequest, NextResponse } from "next/server";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import { ensureDbInit } from "../../../../../lib/ensureDbInit";
import { pool } from "../../../../../connection.js";
import { authRequired } from "../../../../../middleware/auth";

export const runtime = "nodejs";

const CORS_HEADERS: Record<string, string> = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, OPTIONS",
  "access-control-allow-headers": "Content-Type, Authorization",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

function getExtensionFromMime(mime: string) {
  const m = String(mime || "").toLowerCase();
  if (m.includes("image/jpeg")) return "jpg";
  if (m.includes("image/png")) return "png";
  if (m.includes("image/webp")) return "webp";
  if (m.includes("image/gif")) return "gif";
  return null;
}

export async function POST(request: NextRequest) {
  const authError = authRequired(request);
  if (authError) return authError;

  try {
    await ensureDbInit();

    const user = (request as any).user as any;
    const userId = Number(user?.id);
    const role = String(user?.role || "");
    if (!userId || Number.isNaN(userId) || role !== "admin") {
      return NextResponse.json({ message: "Forbidden" }, { status: 403, headers: CORS_HEADERS });
    }

    const form = await request.formData();
    const file = form.get("image");
    if (!file || typeof file === "string") {
      return NextResponse.json({ message: "image is required" }, { status: 400, headers: CORS_HEADERS });
    }

    const anyFile = file as any;
    const mime = String(anyFile.type || "");
    const ext = getExtensionFromMime(mime);
    if (!ext) {
      return NextResponse.json(
        { message: "Unsupported image type. Use jpg, png, webp, or gif." },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const arrayBuffer = await anyFile.arrayBuffer();
    const buf = Buffer.from(arrayBuffer);

    // Limit size to 5MB
    if (buf.byteLength > 5 * 1024 * 1024) {
      return NextResponse.json({ message: "Image too large (max 5MB)" }, { status: 400, headers: CORS_HEADERS });
    }

    const uploadsDir = path.join(process.cwd(), "uploads", "admin-avatars");
    fs.mkdirSync(uploadsDir, { recursive: true });

    const name = `admin_${userId}_${crypto.randomBytes(8).toString("hex")}.${ext}`;
    const filePath = path.join(uploadsDir, name);
    fs.writeFileSync(filePath, buf);

    const avatarUrl = `/uploads/admin-avatars/${name}`;

    await pool.query("UPDATE users SET avatar_url = $1 WHERE id = $2", [avatarUrl, userId]);

    return NextResponse.json({ success: true, avatarUrl }, { status: 200, headers: CORS_HEADERS });
  } catch (e: any) {
    console.error("POST /admin/profile/avatar:", e);
    return NextResponse.json({ message: "Server error" }, { status: 500, headers: CORS_HEADERS });
  }
}
