#!/usr/bin/env node

/**
 * Find and delete movies matching multiple title search terms via CLI args.
 * Run from the server directory: node delete-movies.js "term1" "term2" ...
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pg from 'pg';
import dotenv from 'dotenv';
import readline from 'readline';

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

const pool = new Pool(config);

function escapeLike(term) {
  return term.replace(/[\\%_]/g, (m) => `\\${m}`);
}

async function askYesNo(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    const answer = await new Promise((resolve) => rl.question(question, resolve));
    return String(answer || '').trim().toLowerCase() === 'yes';
  } finally {
    rl.close();
  }
}

async function findAndDelete() {
  const rawTerms = process.argv.slice(2).map((s) => String(s || '').trim()).filter(Boolean);
  const terms = rawTerms.length > 0 ? rawTerms : ['Bonne Appétit', 'Kesari'];

  console.log('🔍 Searching for movies matching these terms:');
  for (const t of terms) console.log(`  - ${t}`);

  const client = await pool.connect();
  try {
    const whereParts = terms.map((_, i) => `title ILIKE $${i + 1} ESCAPE '\\'`);
    const params = terms.map((t) => `%${escapeLike(t)}%`);

    const { rows } = await client.query(
      `
      SELECT id, title, poster_url, video_url, trailer_url
      FROM movies
      WHERE ${whereParts.join(' OR ')}
      ORDER BY id ASC
    `,
      params
    );
    if (rows.length === 0) {
      console.log('⚠️ No movies found matching those terms in the CURRENT database.');
      console.log('   If these movies were only in your OLD MySQL database, they may no longer exist here.');
      return;
    }

    console.log(`📦 Found ${rows.length} matching movie(s):`);
    rows.forEach(m => {
      console.log(`  - ID ${m.id}: ${m.title}`);
      console.log(`    poster: ${m.poster_url}`);
      console.log(`    video:  ${m.video_url}`);
      console.log(`    trailer:${m.trailer_url}`);
    });

    const confirmed = await askYesNo(`\nType 'yes' to permanently delete these ${rows.length} movie(s): `);
    if (!confirmed) {
      console.log('✅ Cancelled. Nothing was deleted.');
      return;
    }

    console.log('\n🗑️ Deleting these movies and their records...');
    for (const movie of rows) {
      await client.query('DELETE FROM movies WHERE id = $1', [movie.id]);
      console.log(`  ✅ Deleted movie ID ${movie.id}: ${movie.title}`);
    }

    console.log('\n🎉 Done. If you want to delete associated files from pCloud, run the pCloud list command to locate them and use the delete endpoint.');
  } finally {
    client.release();
    await pool.end();
  }
}

findAndDelete().catch((err) => {
  console.error('💥 Script failed:', err);
  process.exit(1);
});
