import mysql from 'mysql2/promise';
import 'dotenv/config';

const pool = mysql.createPool({
  host: 'localhost',
  port: 3306,
  user: 'root',
  password: '',
  database: 'musingafilm'
});

async function addSeasonColumn() {
  try {
    console.log('Adding season column to movies table...');
    
    await pool.query(`
      ALTER TABLE movies 
      ADD COLUMN IF NOT EXISTS season INT NULL 
      AFTER category
    `);
    console.log('✓ Added season column');
    
    // Show current table structure
    const [structure] = await pool.query('DESCRIBE movies');
    console.log('\nCurrent movies table structure:');
    console.table(structure);
    
  } catch (error) {
    console.error('Error adding season column:', error);
  } finally {
    await pool.end();
  }
}

addSeasonColumn();
