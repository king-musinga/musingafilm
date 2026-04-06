import mysql from 'mysql2/promise';
import 'dotenv/config';
import fs from 'fs';
import path from 'path';

const pool = mysql.createPool({
  host: 'localhost',
  port: 3306,
  user: 'root',
  password: '',
  database: 'musingafilm'
});

async function updateMovieVideos() {
  try {
    const uploadsDir = path.join(process.cwd(), 'uploads');
    const files = fs.readdirSync(uploadsDir).filter(f => f.endsWith('.mp4'));
    
    console.log('Found video files:', files);
    
    // Get movies without video URLs
    const [movies] = await pool.query('SELECT id, title FROM movies WHERE video_url IS NULL OR video_url = "" ORDER BY id LIMIT 19');
    
    console.log('Movies without videos:', movies.length);
    
    // Assign video files to movies
    for (let i = 0; i < Math.min(movies.length, files.length); i++) {
      const movie = movies[i];
      const videoFile = files[i];
      const videoUrl = `/uploads/${videoFile}`;
      
      await pool.query(
        'UPDATE movies SET video_url = ? WHERE id = ?',
        [videoUrl, movie.id]
      );
      
      console.log(`Updated movie ${movie.title} (ID: ${movie.id}) with video: ${videoFile}`);
    }
    
    console.log('Video URLs updated successfully!');
    
  } catch (error) {
    console.error('Error:', error);
  } finally {
    await pool.end();
  }
}

updateMovieVideos();
