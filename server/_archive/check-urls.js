import { pool } from './connection.js';

const [rows] = await pool.query('SELECT id, title, poster_url, video_url FROM movies LIMIT 10');
console.log('Movies with URLs:');
rows.forEach(row => {
  console.log(`ID: ${row.id}`);
  console.log(`Title: ${row.title}`);
  console.log(`Poster: ${row.poster_url}`);
  console.log(`Video: ${row.video_url}`);
  console.log('---');
});
process.exit(0);
