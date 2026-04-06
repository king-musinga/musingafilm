import { pool } from './connection.js';
import path from 'path';
import { fileURLToPath } from 'url';

async function migrateDatabase() {
  console.log('🔄 Starting database migration...');
  
  try {
    const columnExists = async (table, column) => {
      const [rows] = await pool.query(
        `SELECT COUNT(*) AS cnt
         FROM INFORMATION_SCHEMA.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE()
           AND TABLE_NAME = ?
           AND COLUMN_NAME = ?`,
        [table, column]
      );
      return Number(rows?.[0]?.cnt || 0) > 0;
    };

    const indexExists = async (table, indexName) => {
      const [rows] = await pool.query(
        `SELECT COUNT(*) AS cnt
         FROM INFORMATION_SCHEMA.STATISTICS
         WHERE TABLE_SCHEMA = DATABASE()
           AND TABLE_NAME = ?
           AND INDEX_NAME = ?`,
        [table, indexName]
      );
      return Number(rows?.[0]?.cnt || 0) > 0;
    };

    // Add video_type column
    if (!(await columnExists('movies', 'video_type'))) {
      await pool.query(`
        ALTER TABLE movies 
        ADD COLUMN video_type ENUM('local', 'embed') NOT NULL DEFAULT 'local' 
        AFTER video_url
      `);
      console.log('✅ Added video_type column');
    } else {
      console.log('ℹ️ video_type column already exists');
    }

    // Update video_url column to support longer URLs (for embed links)
    if (await columnExists('movies', 'video_url')) {
      await pool.query(`
        ALTER TABLE movies 
        MODIFY COLUMN video_url VARCHAR(500)
      `);
      console.log('✅ Updated video_url column to VARCHAR(500)');
    }

    // Add description column
    if (!(await columnExists('movies', 'description'))) {
      await pool.query(`
        ALTER TABLE movies 
        ADD COLUMN description TEXT NULL AFTER category
      `);
      console.log('✅ Added description column');
    } else {
      console.log('ℹ️ description column already exists');
    }

    // Add language column
    if (!(await columnExists('movies', 'language'))) {
      await pool.query(`
        ALTER TABLE movies 
        ADD COLUMN language VARCHAR(50) DEFAULT 'en' NULL AFTER description
      `);
      console.log('✅ Added language column');
    } else {
      console.log('ℹ️ language column already exists');
    }

    // Add country column
    if (!(await columnExists('movies', 'country'))) {
      await pool.query(`
        ALTER TABLE movies 
        ADD COLUMN country VARCHAR(100) NULL AFTER language
      `);
      console.log('✅ Added country column');
    } else {
      console.log('ℹ️ country column already exists');
    }

    // Add duration column (in minutes)
    if (!(await columnExists('movies', 'duration'))) {
      await pool.query(`
        ALTER TABLE movies 
        ADD COLUMN duration INT NULL AFTER rating
      `);
      console.log('✅ Added duration column');
    } else {
      console.log('ℹ️ duration column already exists');
    }

    // Rename release_year to be more consistent
    const hasYear = await columnExists('movies', 'year');
    const hasReleaseYear = await columnExists('movies', 'release_year');
    if (hasYear && !hasReleaseYear) {
      await pool.query(`
        ALTER TABLE movies 
        CHANGE COLUMN year release_year INT NULL
      `);
      console.log('✅ Renamed year to release_year');
    } else if (hasReleaseYear) {
      console.log('ℹ️ release_year column already exists');
    } else {
      console.log('⚠️ Neither year nor release_year exists; skipping rename');
    }

    // Add indexes for better performance
    if (!(await indexExists('movies', 'idx_movies_category'))) {
      await pool.query('CREATE INDEX idx_movies_category ON movies(category)');
      console.log('✅ Added category index');
    } else {
      console.log('ℹ️ idx_movies_category already exists');
    }

    if (!(await indexExists('movies', 'idx_movies_video_type')) && (await columnExists('movies', 'video_type'))) {
      await pool.query('CREATE INDEX idx_movies_video_type ON movies(video_type)');
      console.log('✅ Added video_type index');
    } else {
      console.log('ℹ️ idx_movies_video_type already exists (or video_type missing)');
    }

    if (!(await indexExists('movies', 'idx_movies_release_year')) && (await columnExists('movies', 'release_year'))) {
      await pool.query('CREATE INDEX idx_movies_release_year ON movies(release_year)');
      console.log('✅ Added release_year index');
    } else {
      console.log('ℹ️ idx_movies_release_year already exists (or release_year missing)');
    }

    console.log('🎉 Database migration completed successfully!');
    
  } catch (error) {
    console.error('❌ Migration failed:', error);
    throw error;
  }
}

// Run migration if called directly
const isEntrypoint = (() => {
  try {
    const entry = process.argv[1];
    if (!entry) return false;
    return path.resolve(entry) === path.resolve(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
})();

if (isEntrypoint) {
  migrateDatabase()
    .then(async () => {
      await pool.end();
      process.exit(0);
    })
    .catch(async () => {
      try {
        await pool.end();
      } catch {}
      process.exit(1);
    });
}

export default migrateDatabase;
