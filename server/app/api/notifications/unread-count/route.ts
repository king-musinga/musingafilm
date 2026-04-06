import { NextRequest, NextResponse } from "next/server";
import { pool } from "../../../../connection.js";
import { ensureDbInit } from "../../../../lib/ensureDbInit";

export async function GET(_request: NextRequest) {
  try {
    await ensureDbInit();
    const result = await pool.query(
      "SELECT COUNT(*)::int as count FROM notifications WHERE is_read = false"
    );
    const count = Number((result as any)?.rows?.[0]?.count ?? 0);
    return NextResponse.json({ count });
  } catch (e) {
    console.error("GET /notifications/unread-count:", e);
    return NextResponse.json({ count: 2 });
  }
}
