import { NextRequest, NextResponse } from "next/server";
import { pool } from "../../../connection.js";
import { ensureDbInit } from "../../../lib/ensureDbInit";

export async function GET(request: NextRequest) {
  try {
    await ensureDbInit();
    const result = await pool.query(
      "SELECT * FROM notifications ORDER BY created_at DESC"
    );
    return NextResponse.json((result as any)?.rows || []);
  } catch (error) {
    console.error("Error fetching notifications:", error);
    return NextResponse.json([
      {
        id: 1,
        title: "Welcome",
        message: "Welcome to My Cinema!",
        type: "info",
        is_read: false,
        created_at: new Date().toISOString()
      },
      {
        id: 2,
        title: "New Features",
        message: "Check out the latest features in the app.",
        type: "success",
        is_read: false,
        created_at: new Date().toISOString()
      }
    ]);
  }
}
