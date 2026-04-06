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

async function checkDatabaseFiles() {
  try {
    console.log('🔍 Checking database vs actual files...\n');
    
    // Get all movies from database
    const [movies] = await pool.query(
      'SELECT id, title, poster_url, video_url FROM movies WHERE poster_url IS NOT NULL OR video_url IS NOT NULL'
    );
    
    const uploadsDir = path.join(process.cwd(), 'uploads');
    const actualFiles = fs.readdirSync(uploadsDir);
    
    console.log(`📁 Database has ${movies.length} movies with files`);
    console.log(`📁 Uploads folder has ${actualFiles.length} files\n`);
    
    let issues = [];
    
    for (const movie of movies) {
      console.log(`\n🎬 Movie: ${movie.title} (ID: ${movie.id})`);
      
      // Check poster_url
      if (movie.poster_url && movie.poster_url.startsWith('/uploads/')) {
        const dbFileName = movie.poster_url.replace('/uploads/', '');
        const actualFile = actualFiles.find(f => f.includes(dbFileName.split('-')[1]));
        
        if (actualFile) {
          console.log(`   📸 Poster: ${dbFileName} -> Found as ${actualFile}`);
          
          // Check extension mismatch
          const dbExt = path.extname(dbFileName).toLowerCase();
          const actualExt = path.extname(actualFile).toLowerCase();
          
          if (dbExt !== actualExt) {
            console.log(`   ⚠️  Extension mismatch: DB expects ${dbExt}, actual file is ${actualExt}`);
            issues.push(`poster_ext_mismatch_${movie.id}`);
          }
        } else {
          console.log(`   ❌ Poster: ${dbFileName} -> NOT FOUND`);
          issues.push(`poster_missing_${movie.id}`);
        }
      }
      
      // Check video_url
      if (movie.video_url && movie.video_url.startsWith('/uploads/')) {
        const dbFileName = movie.video_url.replace('/uploads/', '');
        const actualFile = actualFiles.find(f => f.includes(dbFileName.split('-')[1]));
        
        if (actualFile) {
          console.log(`   🎥 Video: ${dbFileName} -> Found as ${actualFile}`);
          
          // Check extension mismatch
          const dbExt = path.extname(dbFileName).toLowerCase();
          const actualExt = path.extname(actualFile).toLowerCase();
          
          if (dbExt !== actualExt) {
            console.log(`   ⚠️  Extension mismatch: DB expects ${dbExt}, actual file is ${actualExt}`);
            issues.push(`video_ext_mismatch_${movie.id}`);
          }
        } else {
          console.log(`   ❌ Video: ${dbFileName} -> NOT FOUND`);
          issues.push(`video_missing_${movie.id}`);
        }
      }
    }
    
    // Summary
    console.log('\n📋 Summary:');
    if (issues.length === 0) {
      console.log('✅ All database files match actual files');
    } else {
      console.log(`⚠️  Found ${issues.length} issues:`);
      issues.forEach(issue => console.log(`   - ${issue}`));
      
      console.log('\n💡 To fix extension mismatches, run:');
      console.log('   node fix-file-extensions.js');
    }
    
  } catch (error) {
    console.error('Error checking database files:', error);
  } finally {
    await pool.end();
  }
}

checkDatabaseFiles();
