import { NextRequest, NextResponse } from "next/server";
import { pool } from "../../../../../connection.js";
import { ensureDbInit } from "../../../../../lib/ensureDbInit";
import { authRequired } from "../../../../../middleware/auth";

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  const authError = authRequired(request);
  if (authError) return authError;

  try {
    await ensureDbInit();

    const userId = Number(params.id);
    if (!userId || Number.isNaN(userId)) {
      return NextResponse.json({ message: "Invalid user ID" }, { status: 400 });
    }

    const result = await pool.query("DELETE FROM users WHERE id = $1", [userId]);
    if (((result as any)?.rowCount || 0) === 0) {
      return NextResponse.json({ message: "User not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: "User deleted successfully" });
  } catch (e) {
    console.error("DELETE /admin/users:", e);
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}

export async function PUT(request: NextRequest, { params }: { params: { id: string } }) {
  const authError = authRequired(request);
  if (authError) return authError;

  try {
    await ensureDbInit();

    const userId = Number(params.id);
    if (!userId || Number.isNaN(userId)) {
      return NextResponse.json({ message: "Invalid user ID" }, { status: 400 });
    }

    const body = await request.json().catch(() => null);
    const name = String(body?.name || "").trim();
    const email = String(body?.email || "").trim();

    if (!name || !email) {
      return NextResponse.json({ message: "Name and email are required" }, { status: 400 });
    }

    const result = await pool.query(
      "UPDATE users SET name = $1, email = $2 WHERE id = $3",
      [name, email, userId]
    );

    if (((result as any)?.rowCount || 0) === 0) {
      return NextResponse.json({ message: "User not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: "User updated successfully" });
  } catch (e) {
    console.error("PUT /admin/users:", e);
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}
