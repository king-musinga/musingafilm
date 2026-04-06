// server/routes/admin.js
import express from "express";
import { pool } from "../connection.js";
import { authRequired, requireRole } from "../middleware/auth.js";
import multer from "multer";
import fs from "fs";
import path from "path";
import crypto from "crypto";

const router = express.Router();

router.use(authRequired, requireRole("admin"));

function getDefaultSettings() {
  return {
    siteName: null,
    siteUrl: null,
    adminEmail: null,
    registrationEnabled: null,
    emailNotifications: null,
    downloadTracking: null,
    maintenanceMode: null,
    maxLoginAttempts: null,
    sessionTimeout: null,
    twoFactorRequired: null,
    maxFileSize: null,
    allowedFormats: null,
    adsEnabled: null,
    adProvider: null,
    adBannerUrl: null,
    adVideoUrl: null,
    adFrequency: null,
  };
}

function readSettingsFromMap(map) {
  return {
    siteName: map.siteName || null,
    siteUrl: map.siteUrl || null,
    adminEmail: map.adminEmail || null,
    registrationEnabled: map.registrationEnabled ? map.registrationEnabled === "true" : null,
    emailNotifications: map.emailNotifications ? map.emailNotifications === "true" : null,
    downloadTracking: map.downloadTracking ? map.downloadTracking === "true" : null,
    maintenanceMode: map.maintenanceMode ? map.maintenanceMode === "true" : null,
    maxLoginAttempts: map.maxLoginAttempts ? Number(map.maxLoginAttempts) : null,
    sessionTimeout: map.sessionTimeout ? Number(map.sessionTimeout) : null,
    twoFactorRequired: map.twoFactorRequired ? map.twoFactorRequired === "true" : null,
    maxFileSize: map.maxFileSize ? Number(map.maxFileSize) : null,
    allowedFormats: map.allowedFormats || null,
    adsEnabled: map.adsEnabled ? map.adsEnabled === "true" : null,
    adProvider: map.adProvider || null,
    adBannerUrl: map.adBannerUrl || null,
    adVideoUrl: map.adVideoUrl || null,
    adFrequency: map.adFrequency ? Number(map.adFrequency) : null,
  };
}

function writeSettingsToFallback(entries) {
  global.__settingsFallback = global.__settingsFallback || Object.create(null);
  for (const [k, rawV] of entries) {
    let v = rawV;
    if (typeof rawV === "boolean") v = rawV ? "true" : "false";
    if (typeof rawV === "number") v = String(rawV);
    if (rawV === null || typeof rawV === "undefined") v = "";
    global.__settingsFallback[k] = String(v);
  }
}

async function createNotification({ title, message, type = "info" }) {
  try {
    await pool.query(
      "INSERT INTO notifications (title, message, type, is_read, created_at) VALUES ($1, $2, $3, false, NOW())",
      [String(title || "").slice(0, 255), String(message || ""), type]
    );
  } catch (e) {
    console.error("createNotification failed:", e);
  }
}

// Multer configuration for file uploads
const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, "uploads"),
    filename: (_req, file, cb) => {
      const safeName = file.originalname.replace(/[^a-zA-Z0-9.\-_]/g, "_");
      const unique = Date.now() + "-" + Math.round(Math.random() * 1e9);
      cb(null, unique + "-" + safeName);
    },
  }),
  limits: {
    fileSize: 2 * 1024 * 1024 * 1024,
    fieldSize: 2 * 1024 * 1024 * 1024,
    fields: 20,
    files: 5,
  },
});

function getAvatarExtensionFromMime(mime) {
  const m = String(mime || "").toLowerCase();
  if (m.includes("image/jpeg")) return "jpg";
  if (m.includes("image/png")) return "png";
  if (m.includes("image/webp")) return "webp";
  if (m.includes("image/gif")) return "gif";
  return null;
}

// POST /admin/upload
router.post("/upload", authRequired, upload.single("file"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "file is required" });
    }

    const accessToken = String(process.env.PCLOUD_ACCESS_TOKEN || "").trim();
    const baseUrl = String(process.env.PCLOUD_BASE_URL || "https://api.pcloud.com").replace(/\/+$/, "");

    if (!accessToken) {
      return res.status(500).json({ message: "Server misconfigured: PCLOUD_ACCESS_TOKEN missing" });
    }

    const fileBuf = fs.readFileSync(req.file.path);
    const uploadFile = new File([fileBuf], req.file.originalname, { type: req.file.mimetype });

    const form = new FormData();
    form.append("file", uploadFile, req.file.originalname);
    form.append("access_token", accessToken);

    const uploadRes = await fetch(`${baseUrl}/uploadfile`, {
      method: "POST",
      body: form,
    });

    const uploadJson = await uploadRes.json().catch(() => null);
    if (!uploadRes.ok) {
      return res.status(502).json({ message: "pCloud upload failed", details: uploadJson });
    }

    if (!uploadJson || uploadJson.result !== 0) {
      return res.status(502).json({ message: uploadJson?.error || "pCloud upload failed", details: uploadJson });
    }

    const fileId = Number(uploadJson?.metadata?.[0]?.fileid);
    if (!fileId || Number.isNaN(fileId)) {
      return res.status(502).json({ message: "pCloud upload succeeded but fileId missing", details: uploadJson });
    }

    // Create a direct link that the frontend can use as a normal URL.
    const linkParams = new URLSearchParams({
      access_token: accessToken,
      fileid: String(fileId),
    });
    const linkRes = await fetch(`${baseUrl}/getfilelink`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: linkParams,
    });
    const linkJson = await linkRes.json().catch(() => null);
    if (!linkRes.ok || !linkJson || linkJson.result !== 0) {
      return res.status(502).json({ message: "pCloud getfilelink failed", details: linkJson });
    }

    const host = Array.isArray(linkJson.hosts) ? linkJson.hosts[0] : null;
    const p = String(linkJson.path || "");
    if (!host || !p) {
      return res.status(502).json({ message: "pCloud link response missing hosts/path", details: linkJson });
    }

    const url = `https://${host}${p}`;

    return res.json({
      url,
      fileId,
      filename: req.file.filename,
      originalName: req.file.originalname,
      size: req.file.size,
      mimeType: req.file.mimetype,
      type: req.body?.type || null,
    });
  } catch (e) {
    console.error("POST /admin/upload:", e);
    return res.status(500).json({ message: "Server error" });
  } finally {
    // Cleanup temp file written by multer.
    try {
      if (req?.file?.path) fs.unlinkSync(req.file.path);
    } catch {
      // ignore
    }
  }
});

// POST /admin/profile/avatar
// Expects multipart/form-data with field: image
router.post("/profile/avatar", upload.single("image"), async (req, res) => {
  try {
    const userId = Number(req?.user?.id);
    if (!userId || Number.isNaN(userId)) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    if (!req.file) {
      return res.status(400).json({ message: "image is required" });
    }

    const ext = getAvatarExtensionFromMime(req.file.mimetype);
    if (!ext) {
      try {
        fs.unlinkSync(req.file.path);
      } catch {
        // ignore
      }
      return res.status(400).json({
        message: "Unsupported image type. Use jpg, png, webp, or gif.",
      });
    }

    // Limit avatar size to 5MB
    if (Number(req.file.size || 0) > 5 * 1024 * 1024) {
      try {
        fs.unlinkSync(req.file.path);
      } catch {
        // ignore
      }
      return res.status(400).json({ message: "Image too large (max 5MB)" });
    }

    const uploadsDir = path.join(process.cwd(), "uploads", "admin-avatars");
    fs.mkdirSync(uploadsDir, { recursive: true });

    const name = `admin_${userId}_${crypto.randomBytes(8).toString("hex")}.${ext}`;
    const destinationPath = path.join(uploadsDir, name);

    // Move from default uploads/ location to uploads/admin-avatars with correct extension
    fs.renameSync(req.file.path, destinationPath);

    const avatarUrl = `/uploads/admin-avatars/${name}`;
    await pool.query("UPDATE users SET avatar_url = $1 WHERE id = $2", [avatarUrl, userId]);

    return res.json({ success: true, avatarUrl });
  } catch (e) {
    console.error("POST /admin/profile/avatar:", e);
    return res.status(500).json({ message: "Server error" });
  }
});

// GET /admin/pcloud/list?folderId=0
router.get("/pcloud/list", async (req, res) => {
  try {
    const accessToken = String(process.env.PCLOUD_ACCESS_TOKEN || "").trim();
    const baseUrl = String(process.env.PCLOUD_BASE_URL || "https://api.pcloud.com").replace(/\/+$/, "");
    if (!accessToken) {
      return res.status(500).json({ message: "Server misconfigured: PCLOUD_ACCESS_TOKEN missing" });
    }

    const folderId = Number(req.query.folderId ?? 0);
    if (!Number.isFinite(folderId) || folderId < 0) {
      return res.status(400).json({ message: "folderId must be a non-negative number" });
    }

    // Exact match to working browser call; avoid recursive for now
    const getUrl = new URL(`${baseUrl}/listfolder`);
    getUrl.searchParams.set("access_token", accessToken);
    getUrl.searchParams.set("folderid", String(folderId));

    const getRes = await fetch(getUrl, {
      method: "GET",
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; pCloud-client/1.0)",
      },
    });
    const getData = await getRes.json().catch(() => null);
    if (getRes.ok && getData && getData.result === 0) {
      return res.json({ success: true, data: getData });
    }

    // Fallback to POST (also without recursive)
    const body = new URLSearchParams({
      access_token: accessToken,
      folderid: String(folderId),
    });

    const postRes = await fetch(`${baseUrl}/listfolder`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": "Mozilla/5.0 (compatible; pCloud-client/1.0)",
      },
      body,
    });

    const postData = await postRes.json().catch(() => null);
    if (!postRes.ok) {
      return res.status(502).json({ message: "pCloud listfolder failed", details: postData });
    }
    if (!postData || postData.result !== 0) {
      const code = typeof postData?.result === "number" ? postData.result : null;
      const suffix = code ? ` (code ${code})` : "";
      return res
        .status(502)
        .json({ message: (postData?.error || "pCloud listfolder failed") + suffix, details: postData });
    }

    return res.json({ success: true, data: postData });
  } catch (e) {
    console.error("GET /admin/pcloud/list:", e);
    return res.status(500).json({ message: "Server error" });
  }
});

// GET /admin/pcloud/ping
// Validates that PCLOUD_ACCESS_TOKEN is accepted by pCloud.
router.get("/pcloud/ping", async (_req, res) => {
  try {
    const accessToken = String(process.env.PCLOUD_ACCESS_TOKEN || "").trim();
    const baseUrl = String(process.env.PCLOUD_BASE_URL || "https://api.pcloud.com").replace(/\/+$/, "");
    if (!accessToken) {
      return res.status(500).json({ message: "Server misconfigured: PCLOUD_ACCESS_TOKEN missing" });
    }

    const url = new URL(`${baseUrl}/userinfo`);
    url.searchParams.set("access_token", accessToken);

    const r = await fetch(url, { method: "GET" });
    const data = await r.json().catch(() => null);
    if (!r.ok) {
      return res.status(502).json({ message: "pCloud userinfo failed", details: data });
    }
    if (!data || data.result !== 0) {
      const code = typeof data?.result === "number" ? data.result : null;
      const suffix = code ? ` (code ${code})` : "";
      return res.status(502).json({ message: (data?.error || "pCloud userinfo failed") + suffix, details: data });
    }

    return res.json({ success: true, data });
  } catch (e) {
    console.error("GET /admin/pcloud/ping:", e);
    return res.status(500).json({ message: "Server error" });
  }
});

// GET /admin/stats
router.get("/stats", authRequired, async (_req, res) => {
  try {
    const usersRes = await pool.query("SELECT COUNT(*)::int AS users FROM users");
    const moviesRes = await pool.query("SELECT COUNT(*)::int AS movies FROM movies");
    const viewsRes = await pool
      .query("SELECT COUNT(*)::int AS views24h FROM movie_views WHERE created_at >= NOW() - INTERVAL '1 day'")
      .catch(() => ({ rows: [{ views24h: 0 }] }));
    const revenueRes = await pool
      .query("SELECT COALESCE(SUM(amount),0)::float AS revenue30d FROM payments WHERE created_at >= NOW() - INTERVAL '30 day'")
      .catch(() => ({ rows: [{ revenue30d: 0 }] }));

    const users = Number(usersRes?.rows?.[0]?.users || 0);
    const movies = Number(moviesRes?.rows?.[0]?.movies || 0);
    const views24h = Number(viewsRes?.rows?.[0]?.views24h || 0);
    const revenue30d = Number(revenueRes?.rows?.[0]?.revenue30d || 0);

    res.json({ users, movies, views24h, revenue30d });
  } catch (e) {
    console.error("GET /admin/stats:", e);
    res.status(500).json({ message: "Server error" });
  }
});

// GET /admin/movies?limit=10&page=1&search=
router.get("/movies", authRequired, async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 10, 100);
  const page = Math.max(Number(req.query.page) || 1, 1);
  const search = String(req.query.search || "").trim();
  const offset = (page - 1) * limit;

  try {
    const params = [];
    let where = "";
    if (search) {
      where = "WHERE title ILIKE $1";
      params.push(`%${search}%`);
    }

    const totalRes = await pool.query(`SELECT COUNT(*)::int AS total FROM movies ${where}`, params);
    const total = Number(totalRes?.rows?.[0]?.total || 0);

    const itemsRes = await pool.query(
      `
      SELECT
        id,
        title,
        category,
        release_year AS year,
        rating,
        poster_url AS posterUrl,
        video_url AS videoUrl,
        video_type AS videoType,
        season,
        description,
        language,
        country,
        duration,
        created_at
      FROM movies
      ${where}
      ORDER BY id DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
      `,
      [...params, limit, offset]
    );

    res.json({ items: itemsRes.rows || [], total, page, limit });
  } catch (e) {
    console.error("GET /admin/movies:", e);
    res.status(500).json({ message: "Server error" });
  }
});

// POST /admin/movies
router.post(
  "/movies",
  authRequired,
  upload.fields([
    { name: "thumbnail", maxCount: 1 },
    { name: "video", maxCount: 1 },
  ]),
  async (req, res) => {
    try {
      const {
        title,
        category,
        year,
        rating,
        posterUrl,
        videoUrl,
        season,
        videoType,
        description,
        language,
        country,
        duration,
      } = req.body;

      let thumbnailUrl = posterUrl || "";
      let videoFileUrl = videoUrl || "";

      if (req.files && req.files.thumbnail && req.files.thumbnail[0]) {
        thumbnailUrl = `/uploads/${req.files.thumbnail[0].filename}`;
      }

      if (req.files && req.files.video && req.files.video[0]) {
        videoFileUrl = `/uploads/${req.files.video[0].filename}`;
      }

      if (!title || !category || !year) {
        return res.status(400).json({ message: "Title, category, and year are required" });
      }

      if (category === "Season" && !season) {
        return res.status(400).json({ message: "Season number is required for TV Series" });
      }

      let finalVideoUrl = videoFileUrl;
      let finalVideoType = videoType || "local";

      if (finalVideoType === "embed") {
        const { validateVideoUrl } = await import("../utils/videoUtils.js");

        if (!videoUrl || String(videoUrl).trim() === "") {
          return res.status(400).json({ message: "Embed video URL is required for embed type" });
        }

        const validation = validateVideoUrl(String(videoUrl).trim());
        if (!validation.isValid) {
          return res.status(400).json({ message: validation.error });
        }

        finalVideoUrl = validation.embedUrl;
      } else if (finalVideoType === "local") {
        if (!req.files || !req.files.video || !req.files.video[0]) {
          return res.status(400).json({ message: "Video file is required for local uploads" });
        }
      } else {
        finalVideoType = "local";
      }

      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const result = await client.query(
          `INSERT INTO movies (
            title,
            category,
            release_year,
            rating,
            poster_url,
            video_url,
            video_type,
            season,
            description,
            language,
            country,
            duration,
            created_at
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,NOW())
          RETURNING id`,
          [
            title,
            category,
            Number(year),
            Number(rating || 0),
            thumbnailUrl,
            finalVideoUrl,
            finalVideoType,
            season ? Number(season) : null,
            description || null,
            language || "en",
            country || null,
            duration ? Number(duration) : null,
          ]
        );

        const movieId = Number(result?.rows?.[0]?.id);
        const moviesRes = await client.query(
          `SELECT
            id,
            title,
            category,
            release_year AS year,
            rating,
            poster_url AS posterUrl,
            video_url AS videoUrl,
            video_type AS videoType,
            season,
            description,
            language,
            country,
            duration,
            created_at
          FROM movies WHERE id = $1`,
          [movieId]
        );

        await client.query("COMMIT");

        const movie = moviesRes.rows?.[0];
        res.json(movie);

        await createNotification({
          title: "New movie added",
          message: `"${movie?.title || title}" was added to the library.`,
          type: "success",
        });
      } finally {
        try {
          await client.query("ROLLBACK");
        } catch (_) {}
        client.release();
      }
    } catch (e) {
      console.error("POST /admin/movies:", e);
      res.status(500).json({ message: "Server error" });
    }
  }
);

// PUT /admin/movies/:id (convert local -> link)
router.put("/movies/:id", authRequired, async (req, res) => {
  try {
    const movieId = Number(req.params.id);
    if (!movieId || isNaN(movieId)) {
      return res.status(400).json({ message: "Invalid movie ID" });
    }

    const { videoType, videoUrl, deleteLocal } = req.body || {};

    if (videoType !== "embed") {
      return res.status(400).json({ message: "Only conversion to embed is supported" });
    }

    if (!videoUrl || typeof videoUrl !== "string" || videoUrl.trim() === "") {
      return res.status(400).json({ message: "videoUrl is required for embed" });
    }

    const existingRes = await pool.query("SELECT video_url FROM movies WHERE id = $1", [movieId]);
    if (!existingRes?.rows || existingRes.rows.length === 0) {
      return res.status(404).json({ message: "Movie not found" });
    }

    const oldVideoUrl = existingRes.rows[0].video_url;
    const { validateVideoUrl } = await import("../utils/videoUtils.js");
    const validation = validateVideoUrl(videoUrl.trim());
    if (!validation.isValid) {
      return res.status(400).json({ message: validation.error });
    }

    await pool.query("UPDATE movies SET video_type = $1, video_url = $2 WHERE id = $3", ["embed", validation.embedUrl, movieId]);

    if (deleteLocal === true && typeof oldVideoUrl === "string" && oldVideoUrl.startsWith("/uploads/")) {
      const abs = path.join(process.cwd(), oldVideoUrl.replace(/^\/+/, ""));
      fs.unlink(abs, () => {});
    }

    const moviesRes = await pool.query(
      `SELECT
        id,
        title,
        category,
        release_year AS year,
        rating,
        poster_url AS posterUrl,
        video_url AS videoUrl,
        video_type AS videoType,
        season,
        description,
        language,
        country,
        duration,
        created_at
      FROM movies WHERE id = $1`,
      [movieId]
    );

    const movie = moviesRes.rows?.[0];
    res.json(movie);

    await createNotification({
      title: "Movie updated",
      message: `Movie "${movie?.title || ""}" was updated.`,
      type: "info",
    });
  } catch (e) {
    console.error("PUT /admin/movies/:id:", e);
    res.status(500).json({ message: "Server error" });
  }
});

// DELETE /admin/movies/:id
router.delete("/movies/:id", authRequired, async (req, res) => {
  try {
    const movieId = Number(req.params.id);
    if (!movieId || isNaN(movieId)) {
      return res.status(400).json({ message: "Invalid movie ID" });
    }

    const rowsRes = await pool.query("SELECT poster_url, video_url FROM movies WHERE id = $1", [movieId]);
    const titleRes = await pool.query("SELECT title FROM movies WHERE id = $1", [movieId]).catch(() => ({ rows: [] }));
    const deletedTitle = titleRes?.rows?.[0]?.title || "";
    await pool.query("DELETE FROM movies WHERE id = $1", [movieId]);

    try {
      const toDelete = [];
      if (rowsRes?.rows && rowsRes.rows[0]) {
        for (const key of ["poster_url", "video_url"]) {
          const val = rowsRes.rows[0][key];
          if (typeof val === "string" && val.startsWith("/uploads/")) {
            toDelete.push(path.join(process.cwd(), val.replace(/^\/+/, "")));
          }
        }
      }
      for (const p of toDelete) {
        fs.unlink(p, () => {});
      }
    } catch (_) {}

    res.json({ success: true, message: "Movie deleted successfully" });

    await createNotification({
      title: "Movie deleted",
      message: deletedTitle ? `Movie "${deletedTitle}" was deleted.` : `A movie was deleted (ID ${movieId}).`,
      type: "warning",
    });
  } catch (e) {
    console.error("DELETE /admin/movies:", e);
    res.status(500).json({ message: "Server error" });
  }
});

// GET /admin/users?limit=10&page=1&search=
router.get("/users", authRequired, async (req, res) => {
  const limit = Math.min(Number(req.query.limit) || 10, 100);
  const page = Math.max(Number(req.query.page) || 1, 1);
  const search = String(req.query.search || "").trim();
  const offset = (page - 1) * limit;

  try {
    const params = [];
    let where = "";
    if (search) {
      where = "WHERE name ILIKE $1 OR email ILIKE $2";
      params.push(`%${search}%`, `%${search}%`);
    }

    const totalRes = await pool.query(`SELECT COUNT(*)::int AS total FROM users ${where}`, params);
    const total = Number(totalRes?.rows?.[0]?.total || 0);

    const itemsRes = await pool.query(
      `
      SELECT id, name, email, COALESCE(role, 'user') AS role, created_at
      FROM users
      ${where}
      ORDER BY id DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
      `,
      [...params, limit, offset]
    );

    res.json({ items: itemsRes.rows || [], total, page, limit });
  } catch (e) {
    console.error("GET /admin/users:", e);
    res.status(500).json({ message: "Server error" });
  }
});

// DELETE /admin/users/:id
router.delete("/users/:id", authRequired, async (req, res) => {
  try {
    const userId = Number(req.params.id);
    if (!userId || isNaN(userId)) {
      return res.status(400).json({ message: "Invalid user ID" });
    }

    const result = await pool.query("DELETE FROM users WHERE id = $1", [userId]);
    if ((result?.rowCount || 0) === 0) {
      return res.status(404).json({ message: "User not found" });
    }

    res.json({ success: true, message: "User deleted successfully" });

    await createNotification({
      title: "User deleted",
      message: `A user account was deleted (ID ${userId}).`,
      type: "warning",
    });
  } catch (e) {
    console.error("DELETE /admin/users:", e);
    res.status(500).json({ message: "Server error" });
  }
});

// PUT /admin/users/:id
router.put("/users/:id", authRequired, async (req, res) => {
  try {
    const userId = Number(req.params.id);
    const { name, email } = req.body || {};

    if (!userId || isNaN(userId)) {
      return res.status(400).json({ message: "Invalid user ID" });
    }
    if (!name || !email) {
      return res.status(400).json({ message: "Name and email are required" });
    }

    const result = await pool.query("UPDATE users SET name = $1, email = $2 WHERE id = $3", [name, email, userId]);
    if ((result?.rowCount || 0) === 0) {
      return res.status(404).json({ message: "User not found" });
    }

    res.json({ success: true, message: "User updated successfully" });

    await createNotification({
      title: "User updated",
      message: `User profile was updated (ID ${userId}).`,
      type: "info",
    });
  } catch (e) {
    console.error("PUT /admin/users:", e);
    res.status(500).json({ message: "Server error" });
  }
});

// Ensure settings table exists
async function ensureSettingsTable() {
  await pool.query(
    `CREATE TABLE IF NOT EXISTS settings (
      k VARCHAR(100) PRIMARY KEY,
      v TEXT,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`
  );
}

// GET /admin/settings
router.get("/settings", authRequired, async (_req, res) => {
  try {
    let map = Object.create(null);
    try {
      await ensureSettingsTable();
      const rowsRes = await pool.query("SELECT k, v FROM settings");
      for (const r of rowsRes.rows || []) map[r.k] = r.v;
    } catch (dbErr) {
      console.error("GET /admin/settings (db):", dbErr);
      map = { ...(global.__settingsFallback || Object.create(null)) };
    }

    const defaults = getDefaultSettings();
    const fromMap = readSettingsFromMap(map);
    res.json({ ...defaults, ...fromMap });
  } catch (e) {
    console.error("GET /admin/settings:", e);
    const isProd = process.env.NODE_ENV === "production";
    const defaults = getDefaultSettings();
    res.status(200).json({
      ...defaults,
      ...(isProd
        ? {}
        : {
            _serverError: {
              message: String(e?.message || e),
              name: e?.name,
            },
          }),
    });
  }
});

// PUT /admin/settings
router.put("/settings", authRequired, async (req, res) => {
  try {
    const allowedKeys = [
      "siteName",
      "siteUrl",
      "adminEmail",
      "registrationEnabled",
      "emailNotifications",
      "downloadTracking",
      "maintenanceMode",
      "maxLoginAttempts",
      "sessionTimeout",
      "twoFactorRequired",
      "maxFileSize",
      "allowedFormats",
      "adsEnabled",
      "adProvider",
      "adBannerUrl",
      "adVideoUrl",
      "adFrequency",
    ];

    const payload = req.body || {};
    const entries = Object.entries(payload).filter(([k]) => allowedKeys.includes(k));
    if (entries.length === 0) return res.status(400).json({ message: "No valid settings provided" });

    let savedToDb = false;
    try {
      await ensureSettingsTable();
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        for (const [k, rawV] of entries) {
          let v = rawV;
          if (typeof rawV === "boolean") v = rawV ? "true" : "false";
          if (typeof rawV === "number") v = String(rawV);
          await client.query(
            "INSERT INTO settings (k, v) VALUES ($1, $2) ON CONFLICT (k) DO UPDATE SET v = EXCLUDED.v, updated_at = NOW()",
            [k, v]
          );
        }
        await client.query("COMMIT");
        savedToDb = true;
      } catch (e) {
        await client.query("ROLLBACK");
        throw e;
      } finally {
        client.release();
      }
    } catch (dbErr) {
      console.error("PUT /admin/settings (db):", dbErr);
      writeSettingsToFallback(entries);
    }

    res.json({ success: true, persisted: savedToDb });

    await createNotification({
      title: "Settings updated",
      message: "Admin settings were updated.",
      type: "info",
    });
  } catch (e) {
    console.error("PUT /admin/settings:", e);
    const isProd = process.env.NODE_ENV === "production";
    res.status(500).json({
      message: "Server error",
      ...(isProd
        ? {}
        : {
            error: String(e?.message || e),
            name: e?.name,
          }),
    });
  }
});

// GET /admin/categories
router.get("/categories", authRequired, async (_req, res) => {
  try {
    const rowsRes = await pool.query(
      `SELECT category, COUNT(*) as count
       FROM movies
       WHERE category IS NOT NULL AND category != ''
       GROUP BY category
       ORDER BY count DESC`
    );

    const categories = (rowsRes.rows || []).map((row) => ({
      id: row.category,
      name: row.category,
      count: row.count,
    }));

    res.json(categories);
  } catch (e) {
    console.error("GET /admin/categories:", e);
    res.status(500).json({ message: "Server error" });
  }
});

// GET /admin/analytics-test
router.get("/analytics-test", async (_req, res) => {
  try {
    const rowsRes = await pool.query(
      `SELECT title, 0 AS views
       FROM movies
       ORDER BY id DESC
       LIMIT 10`
    );
    const rows = rowsRes.rows || [];
    res.json({ success: true, topMovies: rows.map((r) => ({ title: r.title, views: 0 })), message: `Found ${rows.length} movies` });
  } catch (e) {
    console.error("GET /admin/analytics-test:", e);
    res.status(500).json({ message: "Server error" });
  }
});

// GET /admin/analytics
router.get("/analytics", authRequired, async (_req, res) => {
  try {
    res.json({ activity: [], topMovies: [], downloadTrends: [], demographics: [] });
  } catch (e) {
    console.error("GET /admin/analytics:", e);
    res.status(500).json({ message: "Server error" });
  }
});

export default router;
