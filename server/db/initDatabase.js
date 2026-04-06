import { pool } from "../connection.js";
import bcrypt from "bcryptjs";

async function safeQuery(sql, params) {
  return pool.query(sql, params);
}

export async function initDatabase() {
  await safeQuery(`CREATE EXTENSION IF NOT EXISTS pgcrypto`);

  await safeQuery(`
    CREATE TABLE IF NOT EXISTS movies (
      id BIGSERIAL PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      category VARCHAR(100),
      description TEXT NULL,
      language VARCHAR(50) NULL DEFAULT 'en',
      country VARCHAR(100) NULL,
      release_year INT,
      rating NUMERIC(3,1),
      duration INT NULL,
      poster_url VARCHAR(500),
      video_url VARCHAR(500),
      trailer_url VARCHAR(500),
      video_type VARCHAR(10) NOT NULL DEFAULT 'local',
      season INT NULL,
      director VARCHAR(255) NULL,
      cast_members TEXT NULL,
      backdrop VARCHAR(500),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT movies_video_type_chk CHECK (video_type IN ('local', 'embed'))
    )
  `);

  await safeQuery(`
    CREATE TABLE IF NOT EXISTS users (
      id BIGSERIAL PRIMARY KEY,
      username VARCHAR(50) UNIQUE NOT NULL,
      email VARCHAR(100) UNIQUE NOT NULL,
      password_hash VARCHAR(255) NOT NULL,
      name VARCHAR(100),
      avatar_url VARCHAR(500) NULL,
      role VARCHAR(20) NOT NULL DEFAULT 'user',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT users_role_chk CHECK (role IN ('user', 'admin'))
    )
  `);

  // Backfill for existing databases
  await safeQuery(`ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url VARCHAR(500) NULL`);

  await safeQuery(`
    CREATE TABLE IF NOT EXISTS notifications (
      id BIGSERIAL PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      message TEXT NOT NULL,
      type VARCHAR(20) NOT NULL DEFAULT 'info',
      is_read BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT notifications_type_chk CHECK (type IN ('info', 'success', 'warning', 'error'))
    )
  `);

  await safeQuery(`
    CREATE TABLE IF NOT EXISTS categories (
      name VARCHAR(100) PRIMARY KEY,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  await safeQuery(`
    CREATE TABLE IF NOT EXISTS comments (
      id BIGSERIAL PRIMARY KEY,
      movie_id BIGINT NOT NULL REFERENCES movies(id) ON DELETE CASCADE,
      username VARCHAR(100) NOT NULL,
      text TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  await safeQuery(`
    CREATE TABLE IF NOT EXISTS movie_ratings (
      movie_id BIGINT NOT NULL REFERENCES movies(id) ON DELETE CASCADE,
      user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      rating SMALLINT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (movie_id, user_id),
      CONSTRAINT movie_ratings_rating_chk CHECK (rating >= 0 AND rating <= 10)
    )
  `);

  await safeQuery(`
    CREATE TABLE IF NOT EXISTS movie_views (
      id BIGSERIAL PRIMARY KEY,
      movie_id BIGINT NOT NULL REFERENCES movies(id) ON DELETE CASCADE,
      user_id BIGINT NULL REFERENCES users(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await safeQuery(`CREATE INDEX IF NOT EXISTS idx_movie_views_movie_id ON movie_views(movie_id)`);
  await safeQuery(`CREATE INDEX IF NOT EXISTS idx_movie_views_created_at ON movie_views(created_at DESC)`);

  await safeQuery(`
    CREATE TABLE IF NOT EXISTS watch_progress (
      id BIGSERIAL PRIMARY KEY,
      user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      movie_id BIGINT NOT NULL REFERENCES movies(id) ON DELETE CASCADE,
      watched_seconds INTEGER NOT NULL DEFAULT 0,
      total_seconds INTEGER NOT NULL DEFAULT 0,
      progress_percent DECIMAL(5,2) GENERATED ALWAYS AS (
        CASE WHEN total_seconds > 0 THEN (watched_seconds::DECIMAL / total_seconds * 100) ELSE 0 END
      ) STORED,
      last_watched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE(user_id, movie_id)
    )
  `);
  await safeQuery(`CREATE INDEX IF NOT EXISTS idx_watch_progress_user_id ON watch_progress(user_id)`);
  await safeQuery(`CREATE INDEX IF NOT EXISTS idx_watch_progress_last_watched_at ON watch_progress(last_watched_at DESC)`);

  await safeQuery(`
    CREATE TABLE IF NOT EXISTS contact_messages (
      id BIGSERIAL PRIMARY KEY,
      name VARCHAR(255) NOT NULL,
      email VARCHAR(255) NOT NULL,
      phone VARCHAR(50) NULL,
      subject VARCHAR(255) NOT NULL,
      message TEXT NOT NULL,
      ip VARCHAR(64) NULL,
      user_agent VARCHAR(512) NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  await safeQuery(`
    CREATE TABLE IF NOT EXISTS newsletter_subscribers (
      id BIGSERIAL PRIMARY KEY,
      email VARCHAR(255) UNIQUE NOT NULL,
      status VARCHAR(20) NOT NULL DEFAULT 'subscribed',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT newsletter_subscribers_status_chk CHECK (status IN ('subscribed', 'unsubscribed'))
    )
  `);
  await safeQuery(`CREATE INDEX IF NOT EXISTS idx_newsletter_subscribers_email ON newsletter_subscribers(email)`);

  await safeQuery(`
    CREATE TABLE IF NOT EXISTS watchlist (
      id BIGSERIAL PRIMARY KEY,
      user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      movie_id BIGINT NOT NULL REFERENCES movies(id) ON DELETE CASCADE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE(user_id, movie_id)
    )
  `);
  await safeQuery(`CREATE INDEX IF NOT EXISTS idx_watchlist_user_id ON watchlist(user_id)`);
  await safeQuery(`CREATE INDEX IF NOT EXISTS idx_watchlist_created_at ON watchlist(created_at DESC)`);

  await safeQuery(`CREATE INDEX IF NOT EXISTS idx_movies_created_at ON movies(created_at DESC)`);
  await safeQuery(`CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON notifications(created_at DESC)`);
  await safeQuery(`CREATE INDEX IF NOT EXISTS idx_users_created_at ON users(created_at DESC)`);
  await safeQuery(`CREATE INDEX IF NOT EXISTS idx_users_email ON users(email)`);
  await safeQuery(`CREATE INDEX IF NOT EXISTS idx_users_name ON users(name)`);

  // Keep updated_at in sync
  await safeQuery(`
    CREATE OR REPLACE FUNCTION set_updated_at() RETURNS TRIGGER AS $$
    BEGIN
      NEW.updated_at = NOW();
      RETURN NEW;
    END;
    $$ language 'plpgsql';
  `);

  await safeQuery(`
    DO $$
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_trigger WHERE tgname = 'trg_users_updated_at'
      ) THEN
        CREATE TRIGGER trg_users_updated_at
        BEFORE UPDATE ON users
        FOR EACH ROW
        EXECUTE FUNCTION set_updated_at();
      END IF;
    END $$;
  `);

  const adminEmail = process.env.ADMIN_EMAIL;
  const adminPassword = process.env.ADMIN_PASSWORD;
  const adminName = process.env.ADMIN_NAME || "Admin";
  const adminUsername = process.env.ADMIN_USERNAME || adminName;

  if (adminEmail && adminPassword) {
    const adminRes = await safeQuery("SELECT id FROM users WHERE email = $1 LIMIT 1", [adminEmail]);
    if (!adminRes?.rows || adminRes.rows.length === 0) {
      const passwordHash = await bcrypt.hash(String(adminPassword), 10);
      await safeQuery(
        "INSERT INTO users (username, email, password_hash, name, role) VALUES ($1, $2, $3, $4, 'admin')",
        [adminUsername, adminEmail, passwordHash, adminName]
      );
      console.log("✅ Seeded admin user");
    }
  }

  console.log("✅ Database schema ready");
}
