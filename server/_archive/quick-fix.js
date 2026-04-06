import mysql from 'mysql2/promise';
import 'dotenv/config';

const pool = mysql.createPool({
  host: 'localhost',
  port: 3306,
  user: 'root',
  password: '',
  database: 'musingafilm'
});

async function quickFix() {
  try {
    console.log('🚀 Quick Database Fix - File Extensions\n');
    
    // Fix poster_url and video_url extensions
    const [result] = await pool.query(`
      UPDATE movies 
      SET poster_url = REPLACE(poster_url, '.jpg', '.mp4'),
          video_url = REPLACE(video_url, '.jpg', '.mp4')
      WHERE poster_url LIKE '%.jpg' 
         OR video_url LIKE '%.jpg'
    `);
    
    console.log(`✅ Updated ${result.affectedRows} database entries`);
    
    // Show what was fixed
    const [fixedMovies] = await pool.query(`
      SELECT id, title, 
             REPLACE(poster_url, '.jpg', '.mp4') as new_poster,
             REPLACE(video_url, '.jpg', '.mp4') as new_video
      FROM movies 
      WHERE poster_url LIKE '%.jpg' 
         OR video_url LIKE '%.jpg'
      LIMIT 5
    `);
    
    console.log('\n📋 Fixed movies (sample):');
    fixedMovies.forEach(movie => {
      console.log(`   ID ${movie.id}: ${movie.title}`);
      if (movie.new_poster && movie.new_poster.includes('.mp4')) {
        console.log(`      Poster: .jpg → .mp4 ✅`);
      }
      if (movie.new_video && movie.new_video.includes('.mp4')) {
        console.log(`      Video: .jpg → .mp4 ✅`);
      }
    });
    
    console.log('\n🎉 Database fix completed!');
    console.log('\n💡 Next steps:');
    console.log('   1. Restart your backend server');
    console.log('   2. Refresh your frontend page');
    console.log('   3. Videos should now play correctly');
    
  } catch (error) {
    console.error('❌ Fix failed:', error);
  } finally {
    await pool.end();
  }
}

quickFix();
