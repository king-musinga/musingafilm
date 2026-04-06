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
    const [rows] = await pool.query('SELECT id, title, category, year FROM movies ORDER BY id LIMIT 5');
    console.log('Sample movies from database:');
    console.table(rows);
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await pool.end();
  }
}

checkMovies();
