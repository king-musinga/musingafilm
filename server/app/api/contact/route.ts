import { NextRequest, NextResponse } from "next/server";
import { pool } from "../../../connection.js";
import { ensureDbInit } from "../../../lib/ensureDbInit";

export const runtime = "nodejs";

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export async function POST(request: NextRequest) {
  try {
    await ensureDbInit();

    const body = await request.json().catch(() => null);
    const name = String(body?.name || "").trim();
    const email = String(body?.email || "").trim();
    const subject = String(body?.subject || "").trim();
    const message = String(body?.message || "").trim();
    const phone = body?.phone !== undefined ? String(body.phone).trim() : null;

    if (!name) return NextResponse.json({ message: "Name is required" }, { status: 400 });
    if (!email) return NextResponse.json({ message: "Email is required" }, { status: 400 });
    if (!isValidEmail(email)) return NextResponse.json({ message: "Invalid email" }, { status: 400 });
    if (!subject) return NextResponse.json({ message: "Subject is required" }, { status: 400 });
    if (!message) return NextResponse.json({ message: "Message is required" }, { status: 400 });
    if (message.length < 10) return NextResponse.json({ message: "Message must be at least 10 characters" }, { status: 400 });
    if (message.length > 5000) return NextResponse.json({ message: "Message too long" }, { status: 400 });

    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || null;
    const userAgent = request.headers.get("user-agent") || null;

    await pool.query(
      `INSERT INTO contact_messages (
        name,
        email,
        phone,
        subject,
        message,
        ip,
        user_agent
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING id`,
      [name, email, phone || null, subject, message, ip, userAgent]
    );

    return NextResponse.json({ success: true });
  } catch (e) {
    console.error("POST /api/contact:", e);
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}
