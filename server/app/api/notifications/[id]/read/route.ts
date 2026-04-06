import { NextRequest, NextResponse } from "next/server";
import { pool } from "@/connection";
import { ensureDbInit } from "@/lib/ensureDbInit";

// PATCH /api/notifications/[id]/read
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // #region agent log
    fetch("http://127.0.0.1:7242/ingest/63122164-3941-41a5-bf82-57b80fc8db74", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ runId: "pre-fix", hypothesisId: "H1", location: "app/api/notifications/[id]/read/route.ts:10", message: "PATCH handler entry", data: { hasParamsPromise: !!params }, timestamp: Date.now() }) }).catch(() => {});
    // #endregion
    await ensureDbInit();
    // #region agent log
    fetch("http://127.0.0.1:7242/ingest/63122164-3941-41a5-bf82-57b80fc8db74", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ runId: "pre-fix", hypothesisId: "H3", location: "app/api/notifications/[id]/read/route.ts:13", message: "DB initialization completed", data: { dbInit: "ok" }, timestamp: Date.now() }) }).catch(() => {});
    // #endregion
    const { id } = await params;
    const notificationId = Number(id);

    if (!notificationId || Number.isNaN(notificationId)) {
      return NextResponse.json({ message: "Invalid notification ID" }, { status: 400 });
    }

    await pool.query(
      "UPDATE notifications SET is_read = TRUE WHERE id = $1",
      [notificationId]
    );
    // #region agent log
    fetch("http://127.0.0.1:7242/ingest/63122164-3941-41a5-bf82-57b80fc8db74", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ runId: "pre-fix", hypothesisId: "H4", location: "app/api/notifications/[id]/read/route.ts:24", message: "Notification marked as read", data: { notificationId }, timestamp: Date.now() }) }).catch(() => {});
    // #endregion

    return NextResponse.json({ success: true });
  } catch (e) {
    console.error("PATCH /api/notifications/[id]/read:", e);
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}
