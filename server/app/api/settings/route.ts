import { NextResponse, NextRequest } from "next/server";
import { pool } from "../../../connection.js";
import { ensureDbInit } from "../../../lib/ensureDbInit";
import { authRequired } from "../../../middleware/auth.js";

async function ensureSettingsTable() {
  await pool.query(
    `CREATE TABLE IF NOT EXISTS settings (
      k TEXT PRIMARY KEY,
      v TEXT,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`
  );
}

const VALID_SETTINGS_KEYS = [
  // Ads
  'adsEnabled', 'adProvider', 'adBannerUrl', 'adVideoUrl', 'adFrequency',
  // Social Media
  'facebookUrl', 'instagramUrl', 'youtubeUrl', 'whatsappUrl', 'twitterUrl', 'tiktokUrl',
  // App Settings
  'appName', 'appDescription', 'appEmail', 'appPhone', 'appAddress'
];

export async function GET() {
  try {
    await ensureDbInit();
    await ensureSettingsTable();

    const result = await pool.query("SELECT k, v FROM settings");
    const map: Record<string, any> = Object.create(null);
    for (const r of result.rows as any[]) map[r.k] = r.v;

    return NextResponse.json({
      // Ads settings
      adsEnabled: map.adsEnabled ? map.adsEnabled === "true" : null,
      adProvider: map.adProvider || null,
      adBannerUrl: map.adBannerUrl || null,
      adVideoUrl: map.adVideoUrl || null,
      adFrequency: map.adFrequency ? Number(map.adFrequency) : null,
      
      // Social media settings
      facebookUrl: map.facebookUrl || null,
      instagramUrl: map.instagramUrl || null,
      youtubeUrl: map.youtubeUrl || null,
      whatsappUrl: map.whatsappUrl || null,
      twitterUrl: map.twitterUrl || null,
      tiktokUrl: map.tiktokUrl || null,
      
      // App settings
      appName: map.appName || "My Cinema",
      appDescription: map.appDescription || null,
      appEmail: map.appEmail || null,
      appPhone: map.appPhone || null,
      appAddress: map.appAddress || null,
    });
  } catch (e) {
    console.error("GET /settings:", e);
    return NextResponse.json({
      adsEnabled: null,
      adProvider: null,
      adBannerUrl: null,
      adVideoUrl: null,
      adFrequency: null,
      facebookUrl: null,
      instagramUrl: null,
      youtubeUrl: null,
      whatsappUrl: null,
      twitterUrl: null,
      tiktokUrl: null,
      appName: "My Cinema",
      appDescription: null,
      appEmail: null,
      appPhone: null,
      appAddress: null,
    });
  }
}

export async function PUT(request: NextRequest) {
  try {
    // Check authentication
    const req = request as any;
    const token = request.headers.get('authorization')?.split(' ')[1];
    
    if (!token) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    await ensureDbInit();
    await ensureSettingsTable();

    const body = await request.json().catch(() => null);
    if (!body) {
      return NextResponse.json(
        { error: "Invalid request body" },
        { status: 400 }
      );
    }

    // Save each setting
    for (const [key, value] of Object.entries(body)) {
      if (VALID_SETTINGS_KEYS.includes(key) && value !== null && value !== undefined) {
        await pool.query(
          `INSERT INTO settings (k, v, updated_at) VALUES ($1, $2, NOW())
           ON CONFLICT (k) DO UPDATE SET v = $2, updated_at = NOW()`,
          [key, String(value)]
        );
      }
    }

    // Return updated settings
    const result = await pool.query("SELECT k, v FROM settings");
    const map: Record<string, any> = Object.create(null);
    for (const r of result.rows as any[]) map[r.k] = r.v;

    return NextResponse.json({
      adsEnabled: map.adsEnabled ? map.adsEnabled === "true" : null,
      adProvider: map.adProvider || null,
      adBannerUrl: map.adBannerUrl || null,
      adVideoUrl: map.adVideoUrl || null,
      adFrequency: map.adFrequency ? Number(map.adFrequency) : null,
      facebookUrl: map.facebookUrl || null,
      instagramUrl: map.instagramUrl || null,
      youtubeUrl: map.youtubeUrl || null,
      whatsappUrl: map.whatsappUrl || null,
      twitterUrl: map.twitterUrl || null,
      tiktokUrl: map.tiktokUrl || null,
      appName: map.appName || "My Cinema",
      appDescription: map.appDescription || null,
      appEmail: map.appEmail || null,
      appPhone: map.appPhone || null,
      appAddress: map.appAddress || null,
    });
  } catch (e) {
    console.error("PUT /settings:", e);
    return NextResponse.json(
      { error: "Failed to update settings" },
      { status: 500 }
    );
  }
}
