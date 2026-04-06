import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { pool } from "../../../../connection.js";
import { ensureDbInit } from "../../../../lib/ensureDbInit";

export const runtime = "nodejs";

function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export async function POST(request: NextRequest) {
  try {
    await ensureDbInit();
    
    const body = await request.json().catch(() => null);
    const email = String(body?.email || "").trim();

    if (!email) return NextResponse.json({ message: "Email is required" }, { status: 400 });
    if (!isValidEmail(email)) return NextResponse.json({ message: "Invalid email" }, { status: 400 });

    // Save to database
    try {
      await pool.query(
        `INSERT INTO newsletter_subscribers (email, status, created_at)
         VALUES ($1, 'subscribed', NOW())
         ON CONFLICT (email) DO UPDATE SET status = 'subscribed'`,
        [email]
      );
    } catch (dbErr) {
      console.error("Failed to save to newsletter:", dbErr);
      // Continue anyway, we'll still try to send email
    }

    const host = process.env.SMTP_HOST;
    const port = process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : undefined;
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;
    const secure = String(process.env.SMTP_SECURE || "").toLowerCase() === "true";

    if (!host || !port || !user || !pass) {
      // Email saved to database even if SMTP not configured
      return NextResponse.json(
        { message: "Email saved! Confirmation email will be sent when SMTP is configured." },
        { status: 200 }
      );
    }

    const appUrl = process.env.APP_PUBLIC_URL || "http://localhost:8081";

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      auth: { user, pass },
    });

    await transporter.verify();

    try {
      await transporter.sendMail({
        from: `MusingaFilms <${user}>`,
        to: email,
        subject: "Welcome to MusingaFilms",
        html: `
          <div style="font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Arial; line-height: 1.6; color: #111;">
            <h2 style="margin: 0 0 12px 0;">Welcome to MusingaFilms</h2>
            <p style="margin: 0 0 12px 0;">Thanks for subscribing. You'll receive updates about new releases and trending movies.</p>
            <p style="margin: 0 0 12px 0;"><a href="${appUrl}" target="_blank" rel="noreferrer">Open MusingaFilms</a></p>
            <p style="margin: 0; color: #555; font-size: 12px;">If you did not subscribe, you can ignore this email.</p>
          </div>
        `,
      });
    } catch (emailErr) {
      console.error("Failed to send email:", emailErr);
      // Email was saved to database, just return success
    }

    return NextResponse.json({ message: "Successfully subscribed to newsletter!" });
  } catch (e) {
    console.error("POST /api/newsletter/subscribe:", e);
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}
