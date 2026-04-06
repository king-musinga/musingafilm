import { NextRequest, NextResponse } from "next/server";
import jwt from "jsonwebtoken";

export function authRequired(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  const cookieToken = request.cookies.get("musingafilm_auth")?.value;
  const bearerToken = authHeader && authHeader.startsWith("Bearer ") ? authHeader.split(" ")[1] : null;
  const token = bearerToken || cookieToken;

  if (!token) {
    return NextResponse.json(
      { message: "Unauthorized: No token provided" },
      { status: 401 }
    );
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET!) as any;
    (request as any).user = decoded;
    return null; // Continue
  } catch (err) {
    return NextResponse.json(
      { message: "Unauthorized: Invalid token" },
      { status: 401 }
    );
  }
}

export function adminRequired(request: NextRequest) {
  const authError = authRequired(request);
  if (authError) return authError;

  const role = String((request as any)?.user?.role || "").toLowerCase();
  if (role !== "admin") {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  return null;
}

/** Decode JWT when present; return null if missing or invalid (no 401). */
export function getOptionalAuthUser(request: NextRequest): { id: number } | null {
  const authHeader = request.headers.get("authorization");
  const cookieToken = request.cookies.get("musingafilm_auth")?.value;
  const bearerToken = authHeader && authHeader.startsWith("Bearer ") ? authHeader.split(" ")[1] : null;
  const token = bearerToken || cookieToken;
  if (!token || !process.env.JWT_SECRET) return null;
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET) as any;
    const id = Number(decoded?.id);
    if (!id || Number.isNaN(id)) return null;
    return { id };
  } catch {
    return null;
  }
}
