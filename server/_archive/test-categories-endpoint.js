import { pool } from './connection.js';

async function testCategoriesEndpoint() {
  try {
    console.log('Testing existing /categories endpoint...');
    
    // Test the same query as the existing /categories endpoint
    const [rows] = await pool.query(
      "SELECT DISTINCT category FROM movies WHERE category IS NOT NULL AND category != '' ORDER BY category"
    );
    
    console.log('Categories from existing endpoint:');
    const categories = rows.map(row => row.category);
    console.log(categories);
    
    // Also get counts for each category
    const [countRows] = await pool.query(
      `SELECT category, COUNT(*) as count 
       FROM movies 
       WHERE category IS NOT NULL AND category != '' 
       GROUP BY category 
       ORDER BY count DESC`
    );
    
    console.log('\nCategories with counts:');
    countRows.forEach(row => {
      console.log(`${row.category}: ${row.count} movies`);
    });
    
  } catch (error) {
    console.error('Categories endpoint test error:', error);
  } finally {
    await pool.end();
  }
}

testCategoriesEndpoint();
