import { pool } from './connection.js';

const [rows] = await pool.query('SELECT id, title, poster_url, video_url FROM movies LIMIT 5');
console.log('Movies with video URLs:');
rows.forEach(row => {
  console.log(`ID: ${row.id}`);
  console.log(`Title: ${row.title}`);
  console.log(`Poster: ${row.poster_url}`);
  console.log(`Video: ${row.video_url}`);
  console.log('---');
});

// Check if video files actually exist
import fs from 'fs';
import path from 'path';

console.log('\nChecking video files:');
rows.forEach(row => {
  if (row.video_url) {
    const videoPath = path.join(process.cwd(), row.video_url);
    const exists = fs.existsSync(videoPath);
    const stats = exists ? fs.statSync(videoPath) : null;
    console.log(`${row.video_url}: ${exists ? 'EXISTS' : 'MISSING'} ${stats ? `(${Math.round(stats.size / 1024 / 1024)}MB)` : ''}`);
  }
});

process.exit(0);
