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

async function fixFileExtensions() {
  try {
    console.log('Fixing file extensions in database...');
    
    // Get all movies with poster_url or video_url
    const [movies] = await pool.query(
      'SELECT id, title, poster_url, video_url FROM movies WHERE poster_url IS NOT NULL OR video_url IS NOT NULL'
    );
    
    const uploadsDir = path.join(process.cwd(), 'uploads');
    
    for (const movie of movies) {
      console.log(`\nProcessing: ${movie.title} (ID: ${movie.id})`);
      
      // Fix poster_url
      if (movie.poster_url && movie.poster_url.startsWith('/uploads/')) {
        const filename = movie.poster_url.replace('/uploads/', '');
        const filePath = path.join(uploadsDir, filename);
        
        if (fs.existsSync(filePath)) {
          const actualExt = path.extname(filePath).toLowerCase();
          const currentExt = path.extname(filename).toLowerCase();
          
          if (actualExt !== currentExt) {
            console.log(`  Poster extension mismatch: DB has ${currentExt}, file has ${actualExt}`);
            
            // Update database with correct extension
            const newPosterUrl = movie.poster_url.replace(currentExt, actualExt);
            await pool.query(
              'UPDATE movies SET poster_url = ? WHERE id = ?',
              [newPosterUrl, movie.id]
            );
            console.log(`  Updated poster_url to: ${newPosterUrl}`);
          }
        } else {
          console.log(`  Poster file not found: ${filePath}`);
        }
      }
      
      // Fix video_url
      if (movie.video_url && movie.video_url.startsWith('/uploads/')) {
        const filename = movie.video_url.replace('/uploads/', '');
        const filePath = path.join(uploadsDir, filename);
        
        if (fs.existsSync(filePath)) {
          const actualExt = path.extname(filePath).toLowerCase();
          const currentExt = path.extname(filename).toLowerCase();
          
          if (actualExt !== currentExt) {
            console.log(`  Video extension mismatch: DB has ${currentExt}, file has ${actualExt}`);
            
            // Update database with correct extension
            const newVideoUrl = movie.video_url.replace(currentExt, actualExt);
            await pool.query(
              'UPDATE movies SET video_url = ? WHERE id = ?',
              [newVideoUrl, movie.id]
            );
            console.log(`  Updated video_url to: ${newVideoUrl}`);
          }
        } else {
          console.log(`  Video file not found: ${filePath}`);
        }
      }
    }
    
    console.log('\n✅ File extension fix completed!');
    
  } catch (error) {
    console.error('Error fixing file extensions:', error);
  } finally {
    await pool.end();
  }
}

fixFileExtensions();
