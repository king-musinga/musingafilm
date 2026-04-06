import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  try {
    const response = NextResponse.json({ message: "Logout successful" });
    response.cookies.set({
      name: "musingafilm_auth",
      value: "",
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 0,
    });
    return response;
  } catch (err) {
    console.error("Logout error:", err);
    return NextResponse.json(
      { message: "Error logging out" },
      { status: 500 }
    );
  }
}
