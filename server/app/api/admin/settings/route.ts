import { NextRequest, NextResponse } from "next/server";
import { pool } from "../../../../connection.js";
import { ensureDbInit } from "../../../../lib/ensureDbInit";
import { authRequired } from "../../../../middleware/auth";

async function ensureSettingsTable() {
  await pool.query(
    `CREATE TABLE IF NOT EXISTS settings (
      k TEXT PRIMARY KEY,
      v TEXT,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`
  );
}

export async function GET(request: NextRequest) {
  const authError = authRequired(request);
  if (authError) return authError;

  try {
    await ensureDbInit();
    await ensureSettingsTable();

    const result = await pool.query("SELECT k, v FROM settings");
    const map: Record<string, any> = Object.create(null);
    for (const r of result.rows as any[]) map[r.k] = r.v;

    return NextResponse.json({
      siteName: map.siteName || null,
      siteUrl: map.siteUrl || null,
      adminEmail: map.adminEmail || null,
      registrationEnabled: map.registrationEnabled ? map.registrationEnabled === "true" : null,
      emailNotifications: map.emailNotifications ? map.emailNotifications === "true" : null,
      downloadTracking: map.downloadTracking ? map.downloadTracking === "true" : null,
      maintenanceMode: map.maintenanceMode ? map.maintenanceMode === "true" : null,
      maxLoginAttempts: map.maxLoginAttempts ? Number(map.maxLoginAttempts) : null,
      sessionTimeout: map.sessionTimeout ? Number(map.sessionTimeout) : null,
      twoFactorRequired: map.twoFactorRequired ? map.twoFactorRequired === "true" : null,
      maxFileSize: map.maxFileSize ? Number(map.maxFileSize) : null,
      allowedFormats: map.allowedFormats || null,
      adsEnabled: map.adsEnabled ? map.adsEnabled === "true" : null,
      adProvider: map.adProvider || null,
      adBannerUrl: map.adBannerUrl || null,
      adVideoUrl: map.adVideoUrl || null,
      adFrequency: map.adFrequency ? Number(map.adFrequency) : null,
    });
  } catch (e) {
    console.error("GET /admin/settings:", e);
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  const authError = authRequired(request);
  if (authError) return authError;

  try {
    await ensureDbInit();
    await ensureSettingsTable();

    const allowedKeys = [
      "siteName",
      "siteUrl",
      "adminEmail",
      "registrationEnabled",
      "emailNotifications",
      "downloadTracking",
      "maintenanceMode",
      "maxLoginAttempts",
      "sessionTimeout",
      "twoFactorRequired",
      "maxFileSize",
      "allowedFormats",
      "adsEnabled",
      "adProvider",
      "adBannerUrl",
      "adVideoUrl",
      "adFrequency",
    ];

    const payload = (await request.json().catch(() => ({}))) as Record<string, any>;
    const entries = Object.entries(payload).filter(([k]) => allowedKeys.includes(k));
    if (entries.length === 0) {
      return NextResponse.json({ message: "No valid settings provided" }, { status: 400 });
    }

    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      for (const [k, rawV] of entries) {
        let v: any = rawV;
        if (typeof rawV === "boolean") v = rawV ? "true" : "false";
        if (typeof rawV === "number") v = String(rawV);
        await client.query(
          "INSERT INTO settings (k, v) VALUES ($1, $2) ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v, updated_at = NOW()",
          [k, v]
        );
      }
      await client.query("COMMIT");
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }

    return NextResponse.json({ success: true });
  } catch (e) {
    console.error("PUT /admin/settings:", e);
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}
