import { NextRequest, NextResponse } from "next/server";
import jwt from "jsonwebtoken";
import { pool } from "../../../../connection.js";
import { ensureDbInit } from "../../../../lib/ensureDbInit";

export async function GET(request: NextRequest) {
  try {
    await ensureDbInit();
    const authHeader = request.headers.get("authorization");
    const cookieToken = request.cookies.get("musingafilm_auth")?.value;
    const bearerToken = authHeader && authHeader.startsWith("Bearer ") ? authHeader.split(" ")[1] : null;
    const token = bearerToken || cookieToken;
    if (!token) {
      return NextResponse.json({ authenticated: false, user: null });
    }
    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as any;

    const userId = Number(decoded?.id);
    let avatarUrl: string | null = null;
    try {
      if (userId && !Number.isNaN(userId)) {
        const r = await pool.query("SELECT avatar_url FROM users WHERE id = $1 LIMIT 1", [userId]);
        avatarUrl = String((r as any)?.rows?.[0]?.avatar_url || "").trim() || null;
      }
    } catch {
      avatarUrl = null;
    }

    return NextResponse.json({
      authenticated: true,
      user: {
        id: decoded.id,
        email: decoded.email,
        username: decoded.username,
        role: decoded.role,
        avatarUrl,
      },
    });
  } catch (err) {
    console.error("Auth check failed:", err);
    return NextResponse.json({ authenticated: false, user: null });
  }
}
