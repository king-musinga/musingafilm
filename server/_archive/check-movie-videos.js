import { pool } from './connection.js';

async function checkMovieVideos() {
  try {
    const [movies] = await pool.query('SELECT id, title, video_url, video FROM movies ORDER BY id DESC LIMIT 10');
    console.log('Recent movies and their video sources:');
    console.table(movies);
    
    console.log('\nVideo URL patterns:');
    movies.forEach(movie => {
      console.log(`${movie.title}: ${movie.video_url || 'No URL'} (video field: ${movie.video || 'No file'})`);
    });
    
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await pool.end();
  }
}

checkMovieVideos();
