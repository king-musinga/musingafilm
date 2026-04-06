import { NextRequest, NextResponse } from "next/server";
import { pool } from "../../../../../connection.js";
import { ensureDbInit } from "../../../../../lib/ensureDbInit";
import { authRequired } from "../../../../../middleware/auth";

export async function PUT(request: NextRequest, { params }: { params: { id: string } }) {
  const authError = authRequired(request);
  if (authError) return authError;

  const idRaw = String(params?.id || "");
  const oldName = decodeURIComponent(idRaw).trim();

  try {
    await ensureDbInit();
    const body = await request.json().catch(() => null);
    const newName = String(body?.name || "").trim();

    if (!oldName) {
      return NextResponse.json({ message: "Invalid category id" }, { status: 400 });
    }

    if (!newName) {
      return NextResponse.json({ message: "Name is required" }, { status: 400 });
    }

    if (newName.length > 100) {
      return NextResponse.json({ message: "Name is too long" }, { status: 400 });
    }

    if (newName === oldName) {
      return NextResponse.json({ success: true, category: { id: newName, name: newName } });
    }

    const existsRes = await pool.query(
      "SELECT name FROM categories WHERE name = $1 LIMIT 1",
      [newName]
    );
    if (((existsRes as any)?.rows || [])?.length) {
      return NextResponse.json({ message: "Category already exists" }, { status: 409 });
    }

    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(
        "INSERT INTO categories (name) VALUES ($1) ON CONFLICT (name) DO NOTHING",
        [newName]
      );
      await client.query("UPDATE movies SET category = $1 WHERE category = $2", [newName, oldName]);
      await client.query("DELETE FROM categories WHERE name = $1", [oldName]);
      await client.query("COMMIT");
    } catch (e) {
      try {
        await client.query("ROLLBACK");
      } catch {
        // ignore rollback failures
      }
      throw e;
    } finally {
      client.release();
    }

    return NextResponse.json({ success: true, category: { id: newName, name: newName } });
  } catch (e) {
    console.error("PUT /admin/categories/[id]:", e);
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  const authError = authRequired(request);
  if (authError) return authError;

  const idRaw = String(params?.id || "");
  const name = decodeURIComponent(idRaw).trim();

  try {
    await ensureDbInit();

    if (!name) {
      return NextResponse.json({ message: "Invalid category id" }, { status: 400 });
    }

    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("UPDATE movies SET category = NULL WHERE category = $1", [name]);
      await client.query("DELETE FROM categories WHERE name = $1", [name]);
      await client.query("COMMIT");
    } catch (e) {
      try {
        await client.query("ROLLBACK");
      } catch {
        // ignore rollback failures
      }
      throw e;
    } finally {
      client.release();
    }

    return NextResponse.json({ success: true });
  } catch (e) {
    console.error("DELETE /admin/categories/[id]:", e);
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}
