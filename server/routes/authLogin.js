// server/routes/authLogin.js
import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { pool } from "../connection.js";

const router = express.Router();

const IS_PROD = process.env.NODE_ENV === "production";
const ENABLE_LOGIN_RATE_LIMIT = String(process.env.ENABLE_LOGIN_RATE_LIMIT || "").toLowerCase() === "true";
const MAX_ATTEMPTS = Number(process.env.LOGIN_MAX_ATTEMPTS || (IS_PROD ? 10 : 50));
const WINDOW_MS = Number(process.env.LOGIN_WINDOW_MS || 10 * 60 * 1000);
const BLOCK_MS = Number(process.env.LOGIN_BLOCK_MS || (IS_PROD ? 15 * 60 * 1000 : 5 * 1000));

const attemptsByIp = new Map();
const attemptsById = new Map();

function getClientIp(req) {
  const xf = String(req.headers["x-forwarded-for"] || "");
  const ip = xf.split(",")[0].trim();
  return ip || req.ip || req.connection?.remoteAddress || "unknown";
}

function normalizeIdentifier(raw) {
  return String(raw || "").trim().toLowerCase();
}

function getState(map, key, now) {
  const existing = map.get(key);
  if (!existing) {
    const fresh = { count: 0, firstAt: now, blockedUntil: 0 };
    map.set(key, fresh);
    return fresh;
  }

  if (existing.firstAt && now - existing.firstAt > WINDOW_MS) {
    existing.count = 0;
    existing.firstAt = now;
  }
  return existing;
}

function isBlocked(state, now) {
  return state.blockedUntil && state.blockedUntil > now;
}

function registerFailure(state, now) {
  state.count += 1;
  if (state.count >= MAX_ATTEMPTS) {
    state.blockedUntil = now + BLOCK_MS;
  }
}

function resetState(map, key) {
  map.delete(key);
}

/**
 * @route   POST /auth/login
 * @desc    Authenticate user and return JWT
 * @access  Public
 */
router.post("/login", async (req, res) => {
  const { email, username, password } = req.body;

  const now = Date.now();
  const ip = getClientIp(req);
  const identifier = normalizeIdentifier(email || username);

  try {
    const hasCookieHeader = Boolean(req.headers.cookie);
    console.log("/auth/login:", { ip, identifier, hasCookieHeader });
  } catch {}

  const ipState = ENABLE_LOGIN_RATE_LIMIT ? getState(attemptsByIp, ip, now) : null;
  const idState = ENABLE_LOGIN_RATE_LIMIT && identifier ? getState(attemptsById, identifier, now) : null;

  if (ENABLE_LOGIN_RATE_LIMIT) {
    const ipBlocked = ipState ? isBlocked(ipState, now) : false;
    const idBlocked = idState ? isBlocked(idState, now) : false;
    if (ipBlocked || idBlocked) {
      const blockedUntil = Math.max(ipState?.blockedUntil || 0, idState?.blockedUntil || 0);
      const retryAfterSeconds = Math.max(1, Math.ceil((blockedUntil - now) / 1000));
      res.set("Retry-After", String(retryAfterSeconds));
      return res.status(429).json({ message: "Too many login attempts. Please try again later." });
    }
  }

  // Validate required fields
  if ((!email && !username) || !password) {
    return res.status(400).json({ message: "Email/username and password are required" });
  }

  try {
    // Fetch user by email or name
    const result = await pool.query(
      "SELECT * FROM users WHERE email = $1 OR name = $2 LIMIT 1",
      [email || "", username || ""]
    );
    const rows = result?.rows || [];

    if (rows.length === 0) {
      if (ENABLE_LOGIN_RATE_LIMIT && ipState) registerFailure(ipState, now);
      if (ENABLE_LOGIN_RATE_LIMIT && idState) registerFailure(idState, now);
      return res.status(401).json({ message: "Invalid email or password" });
    }

    const user = rows[0];

    // Compare password
    const isMatch = await bcrypt.compare(password, user.password_hash || user.password);
    if (!isMatch) {
      if (ENABLE_LOGIN_RATE_LIMIT && ipState) registerFailure(ipState, now);
      if (ENABLE_LOGIN_RATE_LIMIT && idState) registerFailure(idState, now);
      return res.status(401).json({ message: "Invalid email or password" });
    }

    if (ENABLE_LOGIN_RATE_LIMIT) {
      resetState(attemptsByIp, ip);
      if (identifier) resetState(attemptsById, identifier);
    }

    // User role is already in the database
    const userRole = user.role;

    const jwtSecret = process.env.JWT_SECRET || process.env.SESSION_SECRET || "change-me";

    // Generate JWT token
    const token = jwt.sign(
      { id: user.id, email: user.email, username: user.name, role: userRole },
      jwtSecret,
      { expiresIn: "7d" }
    );

    // Respond with user data and token
    // Store user in session
    req.session.user = {
      id: user.id,
      email: user.email,
      username: user.name,
      role: userRole
    };

    try {
      console.log("/auth/login session set:", { sessionID: req.sessionID, userId: user.id, role: userRole });
    } catch {}

    return req.session.save((err) => {
      if (err) {
        console.error("🔥 Session save error:", err);
        return res.status(500).json({ message: "Server error" });
      }

      try {
        console.log("/auth/login session saved:", { sessionID: req.sessionID });
      } catch {}

      return res.json({
        message: "Login successful",
        token,
        user: {
          id: user.id,
          username: user.name,
          name: user.name,
          email: user.email,
          role: userRole
        },
      });
    });
  } catch (err) {
    console.error("🔥 Login error:", err);
    return res.status(500).json({ message: "Server error" });
  }
});

/**
 * @route   POST /auth/logout
 * @desc    Logout user and clear session
 * @access  Public
 */
router.post("/logout", (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).json({ message: "Error logging out" });
    }
    res.clearCookie("musingafilm.sid");
    res.clearCookie("connect.sid");
    res.json({ message: "Logout successful" });
  });
});

/**
 * @route   GET /auth/me
 * @desc    Get current user from session (fallback to JWT)
 * @access  Public
 */
router.get("/me", (req, res) => {
  try {
    console.log("/auth/me:", {
      sessionID: req.sessionID,
      hasCookieHeader: Boolean(req.headers.cookie),
      hasUser: Boolean(req.session?.user),
    });
  } catch {}
  
  // First try session-based auth
  if (req.session.user) {
    return res.json({ 
      authenticated: true, 
      user: req.session.user 
    });
  }
  
  // Fallback to JWT if session fails
  const authHeader = req?.headers?.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.split(" ")[1];
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET || process.env.SESSION_SECRET || "change-me");
      return res.json({ 
        authenticated: true, 
        user: decoded 
      });
    } catch (err) {
      // Token invalid, continue to unauthenticated response
    }
  }
  
  return res.json({ 
    authenticated: false, 
    user: null 
  });
});

export default router;
