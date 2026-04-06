import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { pool } from "../../../../connection.js";
import { ensureDbInit } from "../../../../lib/ensureDbInit";

export async function POST(request: NextRequest) {
  try {
    await ensureDbInit();

    const { name, email, password } = await request.json();

    if (!name || !email || !password) {
      return NextResponse.json({ message: "All fields are required" }, { status: 400 });
    }

    const existingRes = await pool.query("SELECT id FROM users WHERE email = $1", [email]);
    if (((existingRes as any)?.rows || []).length > 0) {
      return NextResponse.json({ message: "Email already registered" }, { status: 409 });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    await pool.query(
      "INSERT INTO users (name, email, password_hash, username) VALUES ($1, $2, $3, $4)",
      [name, email, hashedPassword, name]
    );

    return NextResponse.json({ message: "Account created successfully" }, { status: 201 });
  } catch (e) {
    console.error("POST /users/register:", e);
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}
