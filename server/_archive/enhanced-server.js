import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import path from "path";
import fs from "fs";
import multer from "multer";
import session from "express-session";
import { pool } from "./connection.js";
import authRouter from "./routes/authLogin.js";
import usersRouter from "./routes/authRegister.js";
import adminRouter from "./routes/admin.js";
import thumbnailRouter from "./thumbnail-api.js";

const app = express();
const PORT = process.env.PORT || 4001;

// 🔧 ENHANCED MIDDLEWARE SETUP
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" },
}));

app.use(cors({ 
  origin: ["http://localhost:8080", "http://localhost:3000", "http://localhost:8081"], 
  credentials: true,
  methods: ["GET", "POST", "PUT", "DELETE"] 
}));

app.use(express.json({ limit: "2gb" }));
app.use(express.urlencoded({ limit: "2gb", extended: true, parameterLimit: 100000 }));

app.use(morgan("dev"));

// 🔧 SESSION SETUP
app.use(session({
  secret: process.env.JWT_SECRET || 'your-secret-key',
  resave: false,
  saveUninitialized: false,
  cookie: {
    secure: false,
    maxAge: 24 * 60 * 60 * 1000
  }
}));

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
    const [rows] = await pool.query("SELECT 1 AS ok");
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

// 📁 DATABASE TABLE SETUP (existing code remains the same)
(async () => {
  try {
    // Movies table setup
    await pool.query(`
      CREATE TABLE IF NOT EXISTS movies (
        id INT AUTO_INCREMENT PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        category VARCHAR(100),
        description TEXT NULL,
        language VARCHAR(50) NULL DEFAULT 'en',
        country VARCHAR(100) NULL,
        release_year INT,
        rating DECIMAL(2,1),
        duration INT NULL,
        poster_url VARCHAR(500),
        video_url VARCHAR(500),
        video_type ENUM('local', 'embed') NOT NULL DEFAULT 'local',
        season INT NULL,
        director VARCHAR(255) NULL,
        cast TEXT NULL,
        backdrop VARCHAR(500),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Users table setup
    await pool.query(`
      CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        username VARCHAR(50) UNIQUE NOT NULL,
        email VARCHAR(100) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        name VARCHAR(100),
        role ENUM('user', 'admin') DEFAULT 'user',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);

    // Notifications table setup
    await pool.query(`
      CREATE TABLE IF NOT EXISTS notifications (
        id INT AUTO_INCREMENT PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        message TEXT NOT NULL,
        type ENUM('info', 'success', 'warning', 'error') DEFAULT 'info',
        is_read BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    console.log("✅ Database tables verified");
    
  } catch (e) {
    console.error("❌ Database setup failed:", e);
  }
})();

// 🔄 ROUTES
app.use("/auth", authRouter);
app.use("/users", usersRouter);
app.use("/admin", adminRouter);
app.use("/api", thumbnailRouter);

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
