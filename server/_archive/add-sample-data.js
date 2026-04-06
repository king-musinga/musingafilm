import mysql from 'mysql2/promise';
import 'dotenv/config';

const pool = mysql.createPool({
  host: 'localhost',
  port: 3306,
  user: 'root',
  password: '',
  database: 'musingafilm'
});

async function addSampleMovieData() {
  try {
    console.log('Adding sample movie data...');
    
    // Sample data for a few movies
    const sampleData = [
      {
        id: 2,
        title: 'BONNE_APPETIT EP01',
        description: 'A delightful cooking show that explores the art of French cuisine with modern twists. Join Chef Jean-Pierre as he takes you on a culinary journey through traditional recipes and innovative techniques.',
        director: 'Jean-Pierre Dubois',
        cast: JSON.stringify([
          { name: 'Jean-Pierre Dubois', role: 'Host/Chef' },
          { name: 'Marie Laurent', role: 'Guest Chef' },
          { name: 'Pierre Bernard', role: 'Sous Chef' }
        ]),
        language: 'French',
        country: 'France',
        duration: '45 min'
      },
      {
        id: 3,
        title: 'WAR 2 A',
        description: 'An intense action-packed sequel that continues the saga of elite soldiers fighting against global terrorism. With stunning visuals and heart-pounding combat sequences, this film delivers non-stop excitement from start to finish.',
        director: 'Raj Kumar',
        cast: JSON.stringify([
          { name: 'Vijay Kumar', role: 'Commander' },
          { name: 'Priya Sharma', role: 'Agent' },
          { name: 'Rahul Singh', role: 'Captain' },
          { name: 'Anita Patel', role: 'Intelligence Officer' }
        ]),
        language: 'Hindi',
        country: 'India',
        duration: '2h 30min'
      },
      {
        id: 6,
        title: 'THE BAD GUYS Cartoon',
        description: 'A hilarious animated adventure following a group of reformed villains who try to do good deeds. When their past comes back to haunt them, they must use their unique skills to save the day in this family-friendly comedy.',
        director: 'Mike Johnson',
        cast: JSON.stringify([
          { name: 'Tom Hanks', role: 'Mr. Wolf (Voice)' },
          { name: 'Will Smith', role: 'Mr. Snake (Voice)' },
          { name: 'Emma Stone', role: 'Ms. Tarantula (Voice)' },
          { name: 'Chris Rock', role: 'Mr. Shark (Voice)' }
        ]),
        language: 'English',
        country: 'USA',
        duration: '1h 40min'
      }
    ];
    
    for (const movie of sampleData) {
      await pool.query(`
        UPDATE movies 
        SET description = ?, director = ?, cast = ?, language = ?, country = ?, duration = ?
        WHERE id = ?
      `, [
        movie.description,
        movie.director,
        movie.cast,
        movie.language,
        movie.country,
        movie.duration,
        movie.id
      ]);
      
      console.log(`✓ Updated data for ${movie.title}`);
    }
    
    console.log('\nSample movie data added successfully!');
    
    // Show updated data
    const [rows] = await pool.query('SELECT id, title, description, director, language, country, duration FROM movies WHERE id IN (2, 3, 6)');
    console.log('\nUpdated movies:');
    console.table(rows);
    
  } catch (error) {
    console.error('Error adding sample data:', error);
  } finally {
    await pool.end();
  }
}

addSampleMovieData();
