import jwt from "jsonwebtoken";
// import { NextResponse } from "next/server"; // commented out to avoid import error

export function authRequired(req, res, next) {
  // Next.js Route Handler usage: authRequired(request)
  // Express usage: authRequired(req, res, next)
  const isNextRequest =
    req &&
    typeof req === "object" &&
    req.headers &&
    typeof req.headers.get === "function" &&
    res === undefined;

  if (isNextRequest) {
    const authHeader = req.headers.get("authorization");
    const cookieToken = req.cookies?.get?.("musingafilm_auth")?.value;
    const bearerToken = authHeader && authHeader.startsWith("Bearer ") ? authHeader.split(" ")[1] : null;
    const token = bearerToken || cookieToken;

    if (!token) {
      return NextResponse.json(
        { message: "Unauthorized: No token provided" },
        { status: 401 }
      );
    }

    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      req.user = decoded;
      return null;
    } catch (_err) {
      return NextResponse.json(
        { message: "Unauthorized: Invalid token" },
        { status: 401 }
      );
    }
  }

  if (req?.session?.user) {
    req.user = req.session.user;
    return next();
  }

  const authHeader = req?.headers?.authorization;
  const cookieToken = req?.cookies?.musingafilm_auth;
  const bearerToken = authHeader && authHeader.startsWith("Bearer ") ? authHeader.split(" ")[1] : null;
  const token = bearerToken || cookieToken;

  if (!token) {
    return res.status(401).json({ message: "Unauthorized: No token provided" });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = decoded; // attach user info to request object
    next(); // continue to the route
  } catch (err) {
    return res.status(401).json({ message: "Unauthorized: Invalid token" });
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: "Unauthorized" });
    }
    const hasRole = roles.includes(req.user.role);
    if (!hasRole) {
      return res.status(403).json({ message: "Forbidden: insufficient role" });
    }
    next();
  };
}
