import { NextRequest, NextResponse } from "next/server";
import { pool } from "../../../connection.js";
import { ensureDbInit } from "../../../lib/ensureDbInit";
import fs from "fs";
import path from "path";

export async function GET(request: NextRequest) {
  try {
    await ensureDbInit();
    const result = await pool.query("SELECT 1 AS ok");
    const rows = (result as any)?.rows || [];
    const uploadsDir = path.join(process.cwd(), "uploads");
    return NextResponse.json({
      status: "ok",
      db: rows?.[0]?.ok === 1 ? "connected" : "not connected",
      uploads: fs.existsSync(uploadsDir) ? "ok" : "error",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return NextResponse.json({ status: "error", message: (error as Error).message });
  }
}
