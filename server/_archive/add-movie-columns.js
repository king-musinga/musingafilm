import mysql from 'mysql2/promise';
import 'dotenv/config';

const pool = mysql.createPool({
  host: 'localhost',
  port: 3306,
  user: 'root',
  password: '',
  database: 'musingafilm'
});

async function addMovieColumns() {
  try {
    console.log('Adding missing columns to movies table...');
    
    // Add description column
    await pool.query(`
      ALTER TABLE movies 
      ADD COLUMN IF NOT EXISTS description TEXT 
      AFTER video_url
    `);
    console.log('✓ Added description column');
    
    // Add director column
    await pool.query(`
      ALTER TABLE movies 
      ADD COLUMN IF NOT EXISTS director VARCHAR(255) 
      AFTER description
    `);
    console.log('✓ Added director column');
    
    // Add cast column (JSON array)
    await pool.query(`
      ALTER TABLE movies 
      ADD COLUMN IF NOT EXISTS cast JSON 
      AFTER director
    `);
    console.log('✓ Added cast column');
    
    // Add language column
    await pool.query(`
      ALTER TABLE movies 
      ADD COLUMN IF NOT EXISTS language VARCHAR(100) 
      AFTER cast
    `);
    console.log('✓ Added language column');
    
    // Add country column
    await pool.query(`
      ALTER TABLE movies 
      ADD COLUMN IF NOT EXISTS country VARCHAR(100) 
      AFTER language
    `);
    console.log('✓ Added country column');
    
    // Add duration column
    await pool.query(`
      ALTER TABLE movies 
      ADD COLUMN IF NOT EXISTS duration VARCHAR(50) 
      AFTER country
    `);
    console.log('✓ Added duration column');
    
    console.log('All columns added successfully!');
    
    // Show current table structure
    const [structure] = await pool.query('DESCRIBE movies');
    console.log('\nCurrent movies table structure:');
    console.table(structure);
    
  } catch (error) {
    console.error('Error adding columns:', error);
  } finally {
    await pool.end();
  }
}

addMovieColumns();
