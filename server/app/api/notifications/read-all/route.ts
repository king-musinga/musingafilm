import { NextRequest, NextResponse } from "next/server";
import { pool } from "../../../../connection.js";
import { ensureDbInit } from "../../../../lib/ensureDbInit";

export async function PATCH(_request: NextRequest) {
  try {
    await ensureDbInit();
    await pool.query("UPDATE notifications SET is_read = TRUE WHERE is_read = FALSE");
    return NextResponse.json({ success: true });
  } catch (e) {
    console.error("PATCH /notifications/read-all:", e);
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}
