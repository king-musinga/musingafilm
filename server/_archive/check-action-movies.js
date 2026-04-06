import { pool } from './connection.js';

async function checkActionMovies() {
  try {
    console.log('Checking Action movies in database...\n');
    
    // Count all action movies
    const [[{ count }]] = await pool.query('SELECT COUNT(*) as count FROM movies WHERE category = "Action"');
    console.log(`Total Action movies count: ${count}\n`);
    
    // Show first 15 action movies
    const [rows] = await pool.query('SELECT id, title, category FROM movies WHERE category = "Action" ORDER BY id DESC LIMIT 15');
    console.log('Action movies (showing first 15):');
    rows.forEach((row, i) => {
      console.log(`${i+1}. ID: ${row.id} - ${row.title} - ${row.category}`);
    });
    
    // Show all categories and their counts
    console.log('\nAll categories:');
    const [categories] = await pool.query('SELECT category, COUNT(*) as count FROM movies WHERE category IS NOT NULL AND category != "" GROUP BY category ORDER BY count DESC');
    categories.forEach(cat => {
      console.log(`${cat.category}: ${cat.count} movies`);
    });
    
  } catch (error) {
    console.error('Error:', error.message);
  } finally {
    await pool.end();
  }
}

checkActionMovies();
