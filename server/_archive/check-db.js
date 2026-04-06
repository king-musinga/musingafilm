import { pool } from './connection.js';

async function checkMoviesData() {
  try {
    console.log('Checking movies table...');
    
    // Check if table exists
    const [tables] = await pool.query("SHOW TABLES LIKE 'movies'");
    console.log('Movies table exists:', tables.length > 0);
    
    if (tables.length > 0) {
      // Count movies
      const [[{ count }]] = await pool.query("SELECT COUNT(*) as count FROM movies");
      console.log('Total movies in database:', count);
      
      // Show sample movies
      if (count > 0) {
        const [movies] = await pool.query("SELECT id, title, category, created_at FROM movies LIMIT 5");
        console.log('Sample movies:', movies);
      }
    }
    
    // Check users table
    const [[{ userCount }]] = await pool.query("SELECT COUNT(*) as userCount FROM users");
    console.log('Total users in database:', userCount);
    
  } catch (error) {
    console.error('Database check error:', error);
  } finally {
    await pool.end();
  }
}

checkMoviesData();
