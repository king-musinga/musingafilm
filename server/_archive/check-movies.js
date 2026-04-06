import mysql from 'mysql2/promise';
import 'dotenv/config';

const pool = mysql.createPool({
  host: 'localhost',
  port: 3306,
  user: 'root',
  password: '',
  database: 'musingafilm'
});

async function checkMovies() {
  try {
    const [rows] = await pool.query('SELECT id, title, video_url FROM movies WHERE video_url IS NOT NULL AND video_url != "" LIMIT 10');
    console.log('Movies with video URLs:');
    console.table(rows);
    
    const [allRows] = await pool.query('SELECT COUNT(*) as total, COUNT(video_url) as with_video FROM movies');
    console.log('\nDatabase summary:');
    console.table(allRows);
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await pool.end();
  }
}

checkMovies();
