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

class SmartFileFixer {
  constructor() {
    this.uploadsDir = path.join(process.cwd(), 'uploads');
    this.actualFiles = fs.existsSync(this.uploadsDir) ? fs.readdirSync(this.uploadsDir) : [];
  }

  // Smart file detection - finds the actual file regardless of database extension
  findActualFile(dbPath) {
    if (!dbPath || !dbPath.startsWith('/uploads/')) return null;
    
    const fileName = path.basename(dbPath);
    const baseName = fileName.replace(/\.[^.]+$/, ''); // Remove extension
    
    // Look for files with this base name (any extension)
    const matches = this.actualFiles.filter(file => {
      const fileBaseName = file.replace(/^\d{13}-\d{9}-/, '').replace(/\.[^.]+$/, '');
      return fileBaseName === baseName;
    });
    
    if (matches.length === 0) return null;
    
    // Return the best match (prefer video files for video URLs, images for poster URLs)
    if (dbPath.includes('video_url')) {
      // Prefer .mp4 files for video URLs
      const videoMatch = matches.find(f => f.endsWith('.mp4'));
      return videoMatch || matches[0];
    } else if (dbPath.includes('poster_url')) {
      // Prefer .jpg files for poster URLs, but fallback to any image
      const imageMatch = matches.find(f => /\.(jpg|jpeg|png|gif|webp)$/i.test(f));
      return imageMatch || matches[0];
    }
    
    return matches[0];
  }

  // Intelligent file type detection
  detectFileType(filePath) {
    const ext = path.extname(filePath).toLowerCase();
    const videoExts = ['.mp4', '.webm', '.ogg', '.m3u8'];
    const imageExts = ['.jpg', '.jpeg', '.png', '.gif', '.webp'];
    
    if (videoExts.includes(ext)) return 'video';
    if (imageExts.includes(ext)) return 'image';
    return 'unknown';
  }

  // Smart database correction
  async fixDatabaseEntries() {
    console.log('🧠 Starting intelligent file fix...\n');
    
    try {
      const [movies] = await pool.query(
        'SELECT id, title, poster_url, video_url FROM movies WHERE poster_url IS NOT NULL OR video_url IS NOT NULL'
      );
      
      let fixedCount = 0;
      const issues = [];
      
      for (const movie of movies) {
        let hasIssues = false;
        const fixes = {};
        
        console.log(`\n🎬 Processing: ${movie.title} (ID: ${movie.id})`);
        
        // Smart fix for poster_url
        if (movie.poster_url && movie.poster_url.startsWith('/uploads/')) {
          const actualFile = this.findActualFile(movie.poster_url);
          
          if (actualFile) {
            const dbExt = path.extname(movie.poster_url).toLowerCase();
            const actualExt = path.extname(actualFile).toLowerCase();
            const dbType = this.detectFileType(movie.poster_url);
            const actualType = this.detectFileType(actualFile);
            
            if (dbExt !== actualExt || dbType !== actualType) {
              console.log(`   🖼️  Poster: ${path.basename(movie.poster_url)} -> ${actualFile}`);
              console.log(`      DB: ${dbExt} (${dbType}), Actual: ${actualExt} (${actualType})`);
              
              fixes.poster_url = `/uploads/${actualFile}`;
              hasIssues = true;
            } else {
              console.log(`   ✅ Poster: ${path.basename(movie.poster_url)} - OK`);
            }
          } else {
            console.log(`   ❌ Poster: ${path.basename(movie.poster_url)} - NOT FOUND`);
            fixes.poster_url = null;
            hasIssues = true;
          }
        }
        
        // Smart fix for video_url
        if (movie.video_url && movie.video_url.startsWith('/uploads/')) {
          const actualFile = this.findActualFile(movie.video_url);
          
          if (actualFile) {
            const dbExt = path.extname(movie.video_url).toLowerCase();
            const actualExt = path.extname(actualFile).toLowerCase();
            const dbType = this.detectFileType(movie.video_url);
            const actualType = this.detectFileType(actualFile);
            
            if (dbExt !== actualExt || dbType !== actualType) {
              console.log(`   🎥 Video: ${path.basename(movie.video_url)} -> ${actualFile}`);
              console.log(`      DB: ${dbExt} (${dbType}), Actual: ${actualExt} (${actualType})`);
              
              fixes.video_url = `/uploads/${actualFile}`;
              hasIssues = true;
            } else {
              console.log(`   ✅ Video: ${path.basename(movie.video_url)} - OK`);
            }
          } else {
            console.log(`   ❌ Video: ${path.basename(movie.video_url)} - NOT FOUND`);
            fixes.video_url = null;
            hasIssues = true;
          }
        }
        
        // Apply fixes if needed
        if (hasIssues) {
          const setClause = [];
          const values = [];
          
          if (fixes.poster_url !== undefined) {
            setClause.push('poster_url = ?');
            values.push(fixes.poster_url);
          }
          
          if (fixes.video_url !== undefined) {
            setClause.push('video_url = ?');
            values.push(fixes.video_url);
          }
          
          if (setClause.length > 0) {
            values.push(movie.id);
            
            await pool.query(
              `UPDATE movies SET ${setClause.join(', ')} WHERE id = ?`,
              values
            );
            
            fixedCount++;
            issues.push({
              id: movie.id,
              title: movie.title,
              fixes: Object.keys(fixes)
            });
          }
        }
      }
      
      // Summary
      console.log(`\n📊 Summary:`);
      console.log(`   Total movies processed: ${movies.length}`);
      console.log(`   Movies fixed: ${fixedCount}`);
      console.log(`   Success rate: ${((movies.length - fixedCount) / movies.length * 100).toFixed(1)}%`);
      
      if (issues.length > 0) {
        console.log(`\n🔧 Fixed movies:`);
        issues.forEach(issue => {
          console.log(`   ID ${issue.id}: ${issue.title}`);
          console.log(`      Fixed: ${issue.fixes.join(', ')}`);
        });
        
        console.log(`\n✅ Smart file fix completed!`);
        console.log(`\n💡 Next steps:`);
        console.log(`   1. Restart your backend server`);
        console.log(`   2. Refresh your frontend`);
        console.log(`   3. Videos should now play with correct duration`);
      } else {
        console.log(`\n🎉 All files are correctly matched!`);
      }
      
    } catch (error) {
      console.error('❌ Smart fix failed:', error);
    } finally {
      await pool.end();
    }
  }
}

// Run the smart fixer
const fixer = new SmartFileFixer();
fixer.fixDatabaseEntries();
