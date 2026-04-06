import { pool } from './connection.js';

async function checkCategoriesData() {
  try {
    console.log('Checking categories data...');
    
    // Get all categories and their movie counts
    const [rows] = await pool.query(
      `SELECT category, COUNT(*) as count 
       FROM movies 
       WHERE category IS NOT NULL AND category != '' 
       GROUP BY category 
       ORDER BY count DESC`
    );
    
    console.log('Real categories from database:');
    rows.forEach(row => {
      console.log(`${row.category}: ${row.count} movies`);
    });
    
    // Also show all movies with their categories
    const [allMovies] = await pool.query("SELECT title, category FROM movies ORDER BY category");
    console.log('\nAll movies by category:');
    allMovies.forEach(movie => {
      console.log(`${movie.title} - ${movie.category || 'No category'}`);
    });
    
  } catch (error) {
    console.error('Categories check error:', error);
  } finally {
    await pool.end();
  }
}

checkCategoriesData();
