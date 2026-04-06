import "dotenv/config";
import pg from "pg";

const { Pool } = pg;

const { PG_HOST, PG_PORT, PG_USER, PG_PASSWORD, PG_DATABASE, PG_SSL } = process.env;

// Validate environment variables
function requireEnv(name, value) {
  if (!value) {
    console.error(`❌ Missing environment variable: ${name}`);
    process.exit(1);
  }
}

requireEnv("PG_HOST", PG_HOST);
requireEnv("PG_USER", PG_USER);
requireEnv("PG_DATABASE", PG_DATABASE);

// Build the PostgreSQL connection config
const passwordRaw = typeof PG_PASSWORD === "string" ? PG_PASSWORD : "";
const password = passwordRaw.trim() === "" ? undefined : passwordRaw;

const config = {
  host: PG_HOST,
  port: Number(PG_PORT || 5432),
  user: PG_USER,
  ...(password !== undefined ? { password } : {}),
  database: PG_DATABASE,
  max: 10,
};

if (PG_SSL === "true") {
  config.ssl = { rejectUnauthorized: false };
}

export const pool = new Pool(config);

// Immediate test to confirm DB connection
(async () => {
  try {
    await pool.query("SELECT 1");
    console.log("🟢 PostgreSQL connected successfully");
  } catch (err) {
    const redacted = { ...config, password: config.password ? "***" : "" };
    console.error("🔴 PostgreSQL connection failed:", {
      message: err?.message,
      code: err?.code,
      address: err?.address,
      port: err?.port,
      config: redacted,
    });
    process.exit(1);
  }
})();
