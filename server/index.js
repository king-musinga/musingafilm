import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import path from "path";
import fs from "fs";
import multer from "multer";
import session from "express-session";
import jwt from "jsonwebtoken";
import { pool } from "./connection.js";
import { initDatabase } from "./db/initDatabase.js";
import authRouter from "./routes/authLogin.js";
import usersRouter from "./routes/authRegister.js";
import adminRouter from "./routes/admin.js";
import thumbnailRouter from "./thumbnail-api.js";
import { authRequired } from "./middleware/auth.js";

dotenv.config();
dotenv.config({ path: path.join(process.cwd(), ".env.local") });

const app = express();
const PORT = process.env.PORT || 4001;

app.set("trust proxy", 1);

// 🔧 ENHANCED MIDDLEWARE SETUP
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" },
}));

const corsOptions = {
  origin: true,
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With", "Cache-Control", "Pragma", "Expires"],
  exposedHeaders: ["Content-Range", "Accept-Ranges", "Content-Length"],
  optionsSuccessStatus: 204,
};

app.use(cors(corsOptions));
app.options(/.*/, cors(corsOptions));

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin) {
    res.setHeader("Access-Control-Allow-Origin", String(origin));
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,DELETE,OPTIONS");
    res.setHeader(
      "Access-Control-Allow-Headers",
      String(
        req.headers["access-control-request-headers"] ||
          "Content-Type, Authorization, X-Requested-With, Cache-Control, Pragma, Expires"
      )
    );
  }

  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }

  return next();
});

app.use(express.json({ limit: "2gb" }));
app.use(express.urlencoded({ limit: "2gb", extended: true, parameterLimit: 100000 }));

app.use(morgan("dev"));

// 🔧 SESSION SETUP
app.use(session({
  name: "musingafilm.sid",
  secret: process.env.SESSION_SECRET || process.env.JWT_SECRET || "change-me",
  resave: false,
  saveUninitialized: false,
  rolling: true,
  cookie: {
    httpOnly: true,
    secure: "auto",
    sameSite: "lax",
    maxAge: 24 * 60 * 60 * 1000,
  },
}));

app.use((req, _res, next) => {
  try {
    const host = String(req.headers.host || "").toLowerCase();
    const isLocalhost = host.includes("localhost") || host.startsWith("127.0.0.1");
    if (isLocalhost && req.session?.cookie) {
      req.session.cookie.secure = false;
      req.session.cookie.sameSite = "lax";
    } else if (req.session?.cookie) {
      const xfProto = String(req.headers["x-forwarded-proto"] || "").toLowerCase();
      const isSecure = req.secure || xfProto === "https";
      req.session.cookie.secure = isSecure;
      req.session.cookie.sameSite = isSecure ? "none" : "lax";
    }
  } catch {
    // ignore
  }
  next();
});

function getAuthUser(req) {
  if (req?.session?.user?.id) return req.session.user;
  const authHeader = String(req.headers?.authorization || "");
  if (authHeader.startsWith("Bearer ")) {
    const token = authHeader.split(" ")[1];
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET || process.env.SESSION_SECRET || "change-me");
      return decoded;
    } catch {
      return null;
    }
  }
  return null;
}

// ❤️ WATCHLIST API (used by frontend /my-list)
app.get("/watchlist", async (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user?.id) {
      return res.json([]);
    }

    try {
      const result = await pool.query(
        `SELECT m.*
         FROM watchlist w
         JOIN movies m ON m.id = w.movie_id
         WHERE w.user_id = $1
         ORDER BY w.created_at DESC`,
        [user.id]
      );
      return res.json(result?.rows || []);
    } catch (dbErr) {
      const msg = String(dbErr?.message || "");
      if (msg.toLowerCase().includes("watchlist") && msg.toLowerCase().includes("doesn't exist")) {
        return res.json([]);
      }
      if (msg.toLowerCase().includes("unknown table") || (msg.toLowerCase().includes("table") && msg.toLowerCase().includes("does not exist"))) {
        return res.json([]);
      }
      throw dbErr;
    }
  } catch (err) {
    console.error("GET /watchlist error:", err);
    return res.status(500).json({ message: "Server error" });
  }
});

app.get("/api/watchlist", async (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user?.id) {
      return res.json([]);
    }

    try {
      const result = await pool.query(
        `SELECT m.*
         FROM watchlist w
         JOIN movies m ON m.id = w.movie_id
         WHERE w.user_id = $1
         ORDER BY w.created_at DESC`,
        [user.id]
      );
      return res.json(result?.rows || []);
    } catch (dbErr) {
      const msg = String(dbErr?.message || "");
      if (msg.toLowerCase().includes("watchlist") && msg.toLowerCase().includes("doesn't exist")) {
        return res.json([]);
      }
      if (msg.toLowerCase().includes("unknown table") || (msg.toLowerCase().includes("table") && msg.toLowerCase().includes("does not exist"))) {
        return res.json([]);
      }
      throw dbErr;
    }
  } catch (err) {
    console.error("GET /api/watchlist error:", err);
    return res.status(500).json({ message: "Server error" });
  }
});

app.post("/watchlist", async (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user?.id) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const movieId = Number(req.body?.movie_id);
    if (!movieId || Number.isNaN(movieId)) {
      return res.status(400).json({ message: "movie_id is required" });
    }

    const result = await pool.query(
      `INSERT INTO watchlist (user_id, movie_id, created_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (user_id, movie_id) DO UPDATE SET created_at = EXCLUDED.created_at`,
      [user.id, movieId]
    );

    return res.json({ message: "Added to watchlist", result });
  } catch (err) {
    console.error("POST /watchlist error:", err);
    return res.status(500).json({ message: "Server error" });
  }
});

app.post("/api/watchlist", async (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user?.id) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const movieId = Number(req.body?.movie_id);
    if (!movieId || Number.isNaN(movieId)) {
      return res.status(400).json({ message: "movie_id is required" });
    }

    const result = await pool.query(
      `INSERT INTO watchlist (user_id, movie_id, created_at)
       VALUES ($1, $2, NOW())
       ON CONFLICT (user_id, movie_id) DO UPDATE SET created_at = EXCLUDED.created_at`,
      [user.id, movieId]
    );

    return res.json({ message: "Added to watchlist", result });
  } catch (err) {
    console.error("POST /api/watchlist error:", err);
    return res.status(500).json({ message: "Server error" });
  }
});

app.delete("/watchlist/:movieId", async (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user?.id) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const movieId = Number(req.params.movieId);
    if (!movieId || Number.isNaN(movieId)) {
      return res.status(400).json({ message: "movieId is required" });
    }

    await pool.query(`DELETE FROM watchlist WHERE user_id = $1 AND movie_id = $2`, [user.id, movieId]);
    return res.json({ message: "Removed from watchlist" });
  } catch (err) {
    console.error("DELETE /watchlist/:movieId error:", err);
    return res.status(500).json({ message: "Server error" });
  }
});

app.delete("/api/watchlist/:movieId", async (req, res) => {
  try {
    const user = getAuthUser(req);
    if (!user?.id) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const movieId = Number(req.params.movieId);
    if (!movieId || Number.isNaN(movieId)) {
      return res.status(400).json({ message: "movieId is required" });
    }

    await pool.query(`DELETE FROM watchlist WHERE user_id = $1 AND movie_id = $2`, [user.id, movieId]);
    return res.json({ message: "Removed from watchlist" });
  } catch (err) {
    console.error("DELETE /api/watchlist/:movieId error:", err);
    return res.status(500).json({ message: "Server error" });
  }
});

// 📁 UPLOADS DIRECTORY SETUP WITH COMPREHENSIVE ERROR HANDLING
const uploadsDir = path.join(process.cwd(), "uploads");

console.log(`📁 Uploads directory: ${uploadsDir}`);

// Ensure uploads directory exists with proper permissions
try {
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
    console.log("✅ Created uploads directory");
  }
  
  // Verify directory permissions
  fs.accessSync(uploadsDir, fs.constants.R_OK | fs.constants.W_OK);
  console.log("✅ Uploads directory permissions OK");
  
  // Log directory contents for debugging
  const files = fs.existsSync(uploadsDir) ? fs.readdirSync(uploadsDir) : [];
  console.log(`📊 Found ${files.length} files in uploads`);
  
} catch (error) {
  console.error("❌ Uploads directory setup failed:", error);
}

// 🚀 ENHANCED STATIC FILE SERVING
const serveUploads = (req, res, next) => {
  try {
    // Normalize path and prevent directory traversal
    const requestedPath = req.path.replace(/^\/+/, '').replace(/\.\./g, '');
    const filePath = path.join(uploadsDir, requestedPath);
    
    console.log(`📄 Requesting: ${requestedPath} -> ${filePath}`);
    
    // Comprehensive file existence and validation
    if (!fs.existsSync(filePath)) {
      console.log(`❌ File not found: ${filePath}`);
      return res.status(404).json({ 
        error: "File not found", 
        path: requestedPath,
        code: "FILE_NOT_FOUND"
      });
    }
    
    // Check if it's actually a file (not directory)
    const stats = fs.statSync(filePath);
    if (!stats.isFile()) {
      console.log(`❌ Not a file: ${filePath}`);
      return res.status(403).json({ 
        error: "Not a file", 
        path: requestedPath,
        code: "NOT_A_FILE"
      });
    }
    
    // Enhanced MIME type detection
    const ext = path.extname(filePath).toLowerCase().substring(1);
    const mimeTypes = {
      // Video formats
      'mp4': 'video/mp4',
      'webm': 'video/webm', 
      'ogg': 'video/ogg',
      'm3u8': 'application/x-mpegURL',
      'mov': 'video/quicktime',
      'avi': 'video/x-msvideo',
      'mkv': 'video/x-matroska',
      
      // Image formats
      'jpg': 'image/jpeg',
      'jpeg': 'image/jpeg',
      'png': 'image/png',
      'gif': 'image/gif',
      'webp': 'image/webp',
      'svg': 'image/svg+xml',
      'ico': 'image/x-icon',
      'bmp': 'image/bmp'
    };
    
    // Set headers
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Range, Content-Type');
    
    if (mimeTypes[ext]) {
      res.setHeader('Content-Type', mimeTypes[ext]);
      console.log(`✅ MIME type set: ${ext} -> ${mimeTypes[ext]}`);
    } else {
      res.setHeader('Content-Type', 'application/octet-stream');
      console.log(`⚠️  Unknown MIME type for: ${ext}`);
    }
    
    // Enable range requests for videos
    if (['mp4', 'webm', 'ogg', 'm3u8', 'mov', 'avi', 'mkv'].includes(ext)) {
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('Content-Length', stats.size);
      console.log(`✅ Range requests enabled for: ${ext}`);
    }
    
    // Cache control
    res.setHeader('Cache-Control', 'public, max-age=3600'); // 1 hour cache
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    
    // Log successful file serving
    console.log(`✅ Serving file: ${requestedPath} (${stats.size} bytes)`);
    
    // Send file with error handling
    const fileStream = fs.createReadStream(filePath);
    
    fileStream.on('error', (error) => {
      console.error(`❌ Stream error for ${requestedPath}:`, error);
      if (!res.headersSent) {
        res.status(500).json({ 
          error: "File read error", 
          path: requestedPath,
          code: "STREAM_ERROR"
        });
      }
    });
    
    fileStream.on('end', () => {
      console.log(`✅ Completed serving: ${requestedPath}`);
    });
    
    // Handle range requests for video streaming
    const range = req.headers.range;
    if (range && ['mp4', 'webm', 'ogg', 'm3u8'].includes(ext)) {
      const parts = range.replace(/bytes=/, "").split("-");
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? parseInt(parts[1], 10) : stats.size - 1;
      const chunksize = (end - start) + 1;
      
      res.status(206).header({
        'Content-Range': `bytes ${start}-${end}/${stats.size}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': chunksize,
        'Content-Type': mimeTypes[ext],
      });
      
      const stream = fs.createReadStream(filePath, { start, end });
      stream.pipe(res);
      console.log(`✅ Streaming range: ${start}-${end} for ${requestedPath}`);
    } else {
      res.status(200);
      fileStream.pipe(res);
    }
    
  } catch (error) {
    console.error(`❌ Error serving ${req.path}:`, error);
    if (!res.headersSent) {
      res.status(500).json({ 
        error: "Internal server error", 
        path: req.path,
        code: "INTERNAL_ERROR",
        message: error.message
      });
    }
  }
};

// Apply enhanced static serving
app.use("/uploads", serveUploads);

// 🌐 HEALTH CHECK
app.get("/health", async (req, res) => {
  try {
    const result = await pool.query("SELECT 1 AS ok");
    const rows = result?.rows || [];
    return res.status(200).json({
      status: "ok",
      db: rows?.[0]?.ok === 1 ? "connected" : "not connected",
      uploads: fs.existsSync(uploadsDir) ? "ok" : "error",
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    return res.status(500).json({ status: "error", message: error.message });
  }
});

// 📁 DATABASE INIT (repairs missing/corrupted tables)
// Note: MariaDB can report errno=1932 ("doesn't exist in engine") for broken tables.
// initDatabase() detects that and recreates the table so API endpoints stop returning 500.
await initDatabase().catch((e) => {
  console.error("❌ Database init failed:", e);
  process.exit(1);
});

// 🔄 ROUTES
app.use("/auth", authRouter);
app.use("/api/auth", authRouter);
app.use("/users", usersRouter);
app.use("/api/users", usersRouter);
app.use("/admin", adminRouter);
app.use("/api/admin", adminRouter);
app.use("/api", thumbnailRouter);

// 📩 CONTACT US API
app.post("/api/contact", async (req, res) => {
  try {
    const name = String(req.body?.name || "").trim();
    const email = String(req.body?.email || "").trim();
    const subject = String(req.body?.subject || "").trim();
    const message = String(req.body?.message || "").trim();
    const phone = req.body?.phone !== undefined ? String(req.body.phone).trim() : null;

    const isValidEmail = (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || ""));

    if (!name) return res.status(400).json({ message: "Name is required" });
    if (!email) return res.status(400).json({ message: "Email is required" });
    if (!isValidEmail(email)) return res.status(400).json({ message: "Invalid email" });
    if (!subject) return res.status(400).json({ message: "Subject is required" });
    if (!message) return res.status(400).json({ message: "Message is required" });
    if (message.length < 10) return res.status(400).json({ message: "Message must be at least 10 characters" });
    if (message.length > 5000) return res.status(400).json({ message: "Message too long" });

    const ip = (req.headers["x-forwarded-for"] || "").toString().split(",")[0].trim() || null;
    const userAgent = req.headers["user-agent"] || null;

    await pool.query(
      `INSERT INTO contact_messages (
        name,
        email,
        phone,
        subject,
        message,
        ip,
        user_agent,
        created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW())`,
      [name, email, phone || null, subject, message, ip, userAgent]
    );

    return res.json({ success: true });
  } catch (e) {
    console.error("POST /api/contact:", e);
    return res.status(500).json({ message: "Server error" });
  }
});

// 🎬 MOVIES API
app.get('/api/movies', async (req, res) => {
  try {
    const result = await pool.query(
      `
      SELECT
        id,
        title,
        category,
        release_year AS year,
        rating,
        poster_url AS "posterUrl",
        video_url AS "videoUrl",
        trailer_url AS "trailerUrl",
        backdrop AS "backdropUrl",
        created_at,
        description,
        director,
        cast_members AS "castMembers",
        language,
        country,
        duration
      FROM movies
      ORDER BY created_at DESC
      `
    );
    res.json(result?.rows || []);
  } catch (error) {
    console.error('Error fetching movies:', error);
    res.status(500).json({ error: 'Failed to fetch movies' });
  }
});

app.get("/api/search", async (req, res) => {
  try {
    const raw = String(req.query.q || "").trim();
    if (!raw) return res.json([]);

    const terms = raw
      .split(" ")
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 5);

    if (terms.length === 0) return res.json([]);

    const where = terms.map((_, i) => `LOWER(title) LIKE $${i + 1}`).join(" AND ");
    const params = terms.map((t) => `%${t.toLowerCase()}%`);

    const result = await pool.query(
      `SELECT id, title, release_year AS year
       FROM movies
       WHERE ${where}
       ORDER BY created_at DESC
       LIMIT 7`,
      params
    );

    return res.json(result?.rows || []);
  } catch (error) {
    console.error("GET /search:", error);
    return res.status(500).json({ message: "Server error" });
  }
});

// GET /api/movies/suggest?q=... => [{ id, title, year }]
app.get("/api/movies/suggest", async (req, res) => {
  try {
    const raw = String(req.query.q || "").trim();
    if (!raw) return res.json([]);

    const terms = raw
      .split(" ")
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 5);

    if (terms.length === 0) return res.json([]);

    const where = terms.map((_, i) => `LOWER(title) LIKE $${i + 1}`).join(" AND ");
    const params = terms.map((t) => `%${t.toLowerCase()}%`);

    const result = await pool.query(
      `SELECT id, title, release_year AS year
       FROM movies
       WHERE ${where}
       ORDER BY created_at DESC
       LIMIT 7`,
      params
    );

    return res.json(result?.rows || []);
  } catch (error) {
    console.error("GET /movies/suggest:", error);
    return res.status(500).json({ message: "Server error" });
  }
});

// GET /api/movies/:id
app.get("/api/movies/:id", async (req, res) => {
  try {
    const movieId = Number(req.params.id);
    if (!movieId || Number.isNaN(movieId)) {
      return res.status(400).json({ message: "Invalid movie id" });
    }
    const result = await pool.query(
      `
      SELECT
        id,
        title,
        category,
        release_year AS year,
        rating,
        poster_url AS "posterUrl",
        video_url AS "videoUrl",
        trailer_url AS "trailerUrl",
        backdrop AS "backdropUrl",
        created_at,
        description,
        director,
        cast_members AS "castMembers",
        language,
        country,
        duration
      FROM movies
      WHERE id = $1
      LIMIT 1
      `,
      [movieId]
    );
    const rows = result?.rows || [];
    const movie = Array.isArray(rows) ? rows[0] : null;
    if (!movie) return res.status(404).json({ message: "Movie not found" });
    return res.json(movie);
  } catch (error) {
    console.error("GET /movies/:id:", error);
    return res.status(500).json({ message: "Server error" });
  }
});

function tryGetUser(req) {
  try {
    if (req?.session?.user) return req.session.user;
  } catch {}

  const authHeader = req?.headers?.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) return null;
  const token = authHeader.split(" ")[1];
  try {
    const jwtSecret = process.env.JWT_SECRET || process.env.SESSION_SECRET || "change-me";
    return jwt.verify(token, jwtSecret);
  } catch {
    return null;
  }
}

// GET /api/movies/:id/rating => { avg, count, userRating }
app.get("/api/movies/:id/rating", async (req, res) => {
  try {
    const movieId = Number(req.params.id);
    if (!movieId || Number.isNaN(movieId)) {
      return res.status(400).json({ message: "Invalid movie id" });
    }

    let stats = { avg_rating: 0, rating_count: 0 };
    try {
      const statsRes = await pool.query(
        "SELECT ROUND(AVG(rating), 1) AS avg_rating, COUNT(*)::int AS rating_count FROM movie_ratings WHERE movie_id = $1",
        [movieId]
      );
      stats = (statsRes?.rows?.[0] || stats);
    } catch {
      // keep default
    }

    const user = tryGetUser(req);
    const userId = user?.id ? Number(user.id) : null;
    let userRating = null;
    if (userId && Number.isFinite(userId)) {
      const rRes = await pool.query(
        "SELECT rating FROM movie_ratings WHERE movie_id = $1 AND user_id = $2 LIMIT 1",
        [movieId, userId]
      );
      const r = Array.isArray(rRes?.rows) ? rRes.rows[0] : null;
      userRating = r ? Number(r.rating) : null;
    }

    return res.json({
      avg: stats?.avg_rating !== null ? Number(stats?.avg_rating || 0) : 0,
      count: Number(stats?.rating_count || 0),
      userRating,
    });
  } catch (error) {
    console.error("GET /movies/:id/rating:", error);
    return res.status(500).json({ message: "Server error" });
  }
});

// ⭐ MOVIE RATINGS API
// GET /api/movies/ratings?ids=1,2,3
app.get("/api/movies/ratings", async (req, res) => {
  try {
    const rawIds = String(req.query.ids || "").trim();
    if (!rawIds) return res.json({});

    const ids = rawIds
      .split(",")
      .map((v) => Number(String(v).trim()))
      .filter((n) => Number.isFinite(n) && n > 0);

    if (ids.length === 0) return res.json({});

    const placeholders = ids.map((_, i) => `$${i + 1}`).join(",");
    const result = await pool.query(
      `
      SELECT
        movie_id,
        ROUND(AVG(rating), 1) AS avg_rating,
        COUNT(*)::int AS rating_count
      FROM movie_ratings
      WHERE movie_id IN (${placeholders})
      GROUP BY movie_id
      `,
      ids
    );

    const rows = result?.rows || [];

    const out = Object.create(null);
    for (const r of rows) {
      out[String(r.movie_id)] = {
        avg: r.avg_rating !== null ? Number(r.avg_rating) : 0,
        count: Number(r.rating_count || 0),
      };
    }
    return res.json(out);
  } catch (error) {
    console.error("GET /movies/ratings:", error);
    return res.status(500).json({ message: "Server error" });
  }
});

// POST /api/movies/:id/rating  { rating: 1..5 }
app.post("/api/movies/:id/rating", authRequired, async (req, res) => {
  try {
    const movieId = Number(req.params.id);
    if (!movieId || Number.isNaN(movieId)) {
      return res.status(400).json({ message: "Invalid movie id" });
    }

    const userId = Number(req.user?.id);
    if (!userId || Number.isNaN(userId)) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    const rating = Number(req.body?.rating);
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ message: "Rating must be between 1 and 5" });
    }

    await pool.query(
      "INSERT INTO movie_ratings (movie_id, user_id, rating, created_at, updated_at) VALUES ($1, $2, $3, NOW(), NOW()) ON CONFLICT (movie_id, user_id) DO UPDATE SET rating = EXCLUDED.rating, updated_at = NOW()",
      [movieId, userId, rating]
    );

    return res.json({ success: true });
  } catch (error) {
    console.error("POST /movies/:id/rating:", error);
    return res.status(500).json({ message: "Server error" });
  }
});

// 🔔 NOTIFICATIONS API
app.get('/api/notifications', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM notifications ORDER BY created_at DESC');
    res.json(result?.rows || []);
  } catch (error) {
    console.error('Error fetching notifications:', error);
    res.status(500).json({ error: 'Failed to fetch notifications' });
  }
});

app.get('/api/notifications/unread-count', async (req, res) => {
  try {
    const result = await pool.query('SELECT COUNT(*)::int as count FROM notifications WHERE is_read = false');
    res.json({ count: result?.rows?.[0]?.count ?? 0 });
  } catch (error) {
    console.error('Error fetching unread count:', error);
    res.status(500).json({ error: 'Failed to fetch unread count' });
  }
});

app.patch('/api/notifications/:id/read', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!id || Number.isNaN(id)) {
      return res.status(400).json({ message: 'Invalid notification ID' });
    }
    await pool.query('UPDATE notifications SET is_read = true WHERE id = $1', [id]);
    return res.json({ success: true });
  } catch (error) {
    console.error('Error marking notification as read:', error);
    return res.status(500).json({ error: 'Failed to mark notification as read' });
  }
});

// 📂 CATEGORIES API
app.get('/api/categories', async (req, res) => {
  try {
    const result = await pool.query('SELECT DISTINCT category FROM movies WHERE category IS NOT NULL ORDER BY category');
    const categories = result?.rows || [];
    res.json(categories.map(c => c.category));
  } catch (error) {
    console.error('Error fetching categories:', error);
    res.status(500).json({ error: 'Failed to fetch categories' });
  }
});

// ⚙️ PUBLIC SETTINGS API
app.get('/api/settings', async (req, res) => {
  try {
    let map = Object.create(null);
    try {
      // Ensure table exists
      await pool.query(`CREATE TABLE IF NOT EXISTS settings (
        k VARCHAR(100) PRIMARY KEY,
        v TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )`);
      const rowsRes = await pool.query("SELECT k, v FROM settings WHERE k IN ('adsEnabled', 'adProvider', 'adBannerUrl', 'adVideoUrl', 'adFrequency')");
      for (const r of rowsRes.rows || []) map[r.k] = r.v;
    } catch (dbErr) {
      console.error("GET /api/settings (db):", dbErr);
      map = { ...(global.__settingsFallback || Object.create(null)) };
    }

    const defaults = {
      adsEnabled: null,
      adProvider: null,
      adBannerUrl: null,
      adVideoUrl: null,
      adFrequency: null,
    };
    const fromMap = {};
    for (const k of Object.keys(defaults)) {
      if (map[k] !== undefined) fromMap[k] = map[k];
    }
    res.json({ ...defaults, ...fromMap });
  } catch (e) {
    console.error("GET /api/settings:", e);
    res.status(500).json({ error: 'Failed to fetch settings' });
  }
});

// 🚀 SERVER STARTUP WITH ENHANCED ERROR HANDLING
const server = app.listen(PORT, () => {
  console.log(`🚀 Enhanced server running at http://localhost:${PORT}`);
  console.log(`📁 Uploads directory: ${uploadsDir}`);
  console.log(`🌐 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`✅ Static file serving: ENABLED`);
  console.log(`✅ Enhanced error handling: ENABLED`);
  console.log(`✅ Range request support: ENABLED`);
});

// 🛡️ ENHANCED ERROR HANDLING
process.on('uncaughtException', (err) => {
  console.error('🔥 UNCAUGHT EXCEPTION:', err);
  // Don't crash the server
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('🔥 UNHANDLED REJECTION at:', promise, 'reason:', reason);
  // Don't crash the server
});

process.on('SIGTERM', () => {
  console.log('🛑 SIGTERM received, shutting down gracefully');
  server.close(() => {
    console.log('✅ Server closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('🛑 SIGINT received, shutting down gracefully');
  server.close(() => {
    console.log('✅ Server closed');
    process.exit(0);
  });
});

export default app;
