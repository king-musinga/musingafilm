import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { pool } from "../../../../connection.js";
import { ensureDbInit } from "../../../../lib/ensureDbInit";

export async function POST(request: NextRequest) {
  try {
    await ensureDbInit();
    const { email, username, password } = await request.json();

    // Validate required fields
    if ((!email && !username) || !password) {
      return NextResponse.json(
        { message: "Email/username and password are required" },
        { status: 400 }
      );
    }

    // Fetch user by email or name
    const result = await pool.query(
      "SELECT * FROM users WHERE email = $1 OR name = $2 LIMIT 1",
      [email || "", username || ""]
    );
    const rows = (result as any)?.rows || [];

    if (rows.length === 0) {
      return NextResponse.json(
        { message: "Invalid email or password" },
        { status: 401 }
      );
    }

    const user = rows[0] as any;

    // Compare password
    const isMatch = await bcrypt.compare(password, user.password_hash || user.password);
    if (!isMatch) {
      return NextResponse.json(
        { message: "Invalid email or password" },
        { status: 401 }
      );
    }

    const userRole = user.role;

    // Generate JWT token
    const token = jwt.sign(
      { id: user.id, email: user.email, username: user.name, role: userRole },
      process.env.JWT_SECRET!,
      { expiresIn: "7d" }
    );

    const response = NextResponse.json({
      message: "Login successful",
      token,
      user: {
        id: user.id,
        username: user.name,
        name: user.name,
        email: user.email,
        role: userRole,
      },
    });

    response.cookies.set({
      name: "musingafilm_auth",
      value: token,
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
    });

    return response;
  } catch (err) {
    console.error("🔥 Login error:", err);
    return NextResponse.json(
      { message: "Server error" },
      { status: 500 }
    );
  }
}
