#!/usr/bin/env node

/**
 * One-time migration script: move local movie files to pCloud and update DB URLs.
 * Run from the server directory: node migrate-to-pcloud.js
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config({ path: '.env' });
dotenv.config({ path: '.env.local' });

const { Pool } = pg;
const { PG_HOST, PG_PORT, PG_USER, PG_PASSWORD, PG_DATABASE, PG_SSL } = process.env;

function requireEnv(name, value) {
  if (!value) {
    console.error(`❌ Missing environment variable: ${name}`);
    process.exit(1);
  }
}
requireEnv('PG_HOST', PG_HOST);
requireEnv('PG_USER', PG_USER);
requireEnv('PG_DATABASE', PG_DATABASE);

const passwordRaw = typeof PG_PASSWORD === 'string' ? PG_PASSWORD : '';
const password = passwordRaw.trim() === '' ? undefined : passwordRaw;

const config = {
  host: PG_HOST,
  port: Number(PG_PORT || 5432),
  user: PG_USER,
  ...(password !== undefined ? { password } : {}),
  database: PG_DATABASE,
  max: 10,
};
if (PG_SSL === 'true') {
  config.ssl = { rejectUnauthorized: false };
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const UPLOADS_DIR = path.join(__dirname, 'uploads');
const BASE_URL = process.env.PCLOUD_BASE_URL || 'https://api.pcloud.com';
const accessToken = process.env.PCLOUD_ACCESS_TOKEN;

const pool = new Pool(config);

function isLocalUrl(url) {
  return url && (url.includes('localhost:4001/uploads/') || url.startsWith('/uploads/'));
}

function getLocalPathFromUrl(url) {
  if (url.includes('localhost:4001/uploads/')) {
    const relative = url.split('localhost:4001/uploads/')[1];
    return path.join(UPLOADS_DIR, relative);
  }
  if (url.startsWith('/uploads/')) {
    const relative = url.slice('/uploads/'.length);
    return path.join(UPLOADS_DIR, relative);
  }
  return null;
}

async function uploadFileToPCloud(filePath, fileName) {
  const fileBuffer = fs.readFileSync(filePath);
  const form = new FormData();
  form.append('file', new Blob([fileBuffer]), fileName);
  form.append('folderid', '0');
  form.append('access_token', accessToken);

  const response = await fetch(`${BASE_URL}/uploadfile`, {
    method: 'POST',
    body: form,
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`pCloud upload failed: ${response.status} ${err}`);
  }

  const data = await response.json();
  if (data.result !== 0) {
    throw new Error(`pCloud upload error: ${data.error || 'unknown'} (code ${data.result})`);
  }

  return data;
}

async function migrateMovies() {
  console.log('🚀 Starting migration to pCloud...');
  if (!fs.existsSync(UPLOADS_DIR)) {
    console.error(`❌ Uploads directory not found: ${UPLOADS_DIR}`);
    process.exit(1);
  }

  const client = await pool.connect();
  try {
    const { rows } = await client.query(`
      SELECT id, title, poster_url, video_url, trailer_url
      FROM movies
      WHERE poster_url IS NOT NULL OR video_url IS NOT NULL OR trailer_url IS NOT NULL
    `);

    console.log(`📦 Found ${rows.length} movies to check.`);

    for (const movie of rows) {
      console.log(`\n🎬 Processing movie ID ${movie.id}: ${movie.title}`);
      const updates = {};

      for (const [field, url] of Object.entries({
        poster_url: movie.poster_url,
        video_url: movie.video_url,
        trailer_url: movie.trailer_url,
      })) {
        if (!isLocalUrl(url)) {
          console.log(`  ⏩ ${field}: not local, skipping`);
          continue;
        }

        const localPath = getLocalPathFromUrl(url);
        if (!localPath || !fs.existsSync(localPath)) {
          console.log(`  ⚠️  ${field}: local file missing at ${localPath}`);
          continue;
        }

        try {
          console.log(`  ⬆️  Uploading ${field} to pCloud...`);
          const uploadResult = await uploadFileToPCloud(localPath, path.basename(localPath));
          const fileId = uploadResult.fileid;
          if (typeof fileId !== 'number') {
            throw new Error('Upload did not return a valid fileid');
          }

          const pcloudUrl = `${BASE_URL}/getfilelink?access_token=${encodeURIComponent(accessToken)}&fileid=${fileId}`;
          updates[field] = pcloudUrl;
          console.log(`  ✅ ${field}: uploaded -> ${pcloudUrl}`);
        } catch (e) {
          console.error(`  ❌ ${field}: upload failed: ${e.message}`);
        }
      }

      if (Object.keys(updates).length > 0) {
        const setClause = Object.keys(updates).map((k, i) => `${k} = $${i + 2}`).join(', ');
        const values = Object.values(updates);
        await client.query(
          `UPDATE movies SET ${setClause} WHERE id = $1`,
          [movie.id, ...values]
        );
        console.log(`  💾 Updated DB fields: ${Object.keys(updates).join(', ')}`);
      } else {
        console.log(`  📭 No local files to migrate for this movie.`);
      }
    }

    console.log('\n🎉 Migration complete.');
  } finally {
    client.release();
    await pool.end();
  }
}

migrateMovies().catch((err) => {
  console.error('💥 Migration failed:', err);
  process.exit(1);
});
