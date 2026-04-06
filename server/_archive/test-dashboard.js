import { pool } from './connection.js';

async function testAdminDashboard() {
  try {
    console.log('Testing admin dashboard endpoint...');
    
    // Test the same queries as the admin dashboard
    const [[{ users = 0 }]] = await pool.query("SELECT COUNT(*) AS users FROM users");
    const [[{ movies = 0 }]] = await pool.query("SELECT COUNT(*) AS movies FROM movies");
    const [[{ views24h = 0 }]] = await pool.query(
      "SELECT COUNT(*) AS views24h FROM movie_views WHERE created_at >= NOW() - INTERVAL 1 DAY"
    ).catch(() => [[{ views24h: 0 }]]);
    const [[{ revenue30d = 0 }]] = await pool.query(
      "SELECT COALESCE(SUM(amount),0) AS revenue30d FROM payments WHERE created_at >= NOW() - INTERVAL 30 DAY"
    ).catch(() => [[{ revenue30d: 0 }]]);
    const [recentMovies] = await pool.query(
      "SELECT id, title, category, year, rating, poster_url AS posterUrl, created_at FROM movies ORDER BY id DESC LIMIT 10"
    );
    const [recentUsers] = await pool.query(
      "SELECT id, name, email, created_at FROM users ORDER BY id DESC LIMIT 10"
    );
    
    console.log('Stats:', { users, movies, views24h, revenue30d });
    console.log('Recent movies count:', recentMovies.length);
    console.log('Recent users count:', recentUsers.length);
    
  } catch (error) {
    console.error('Dashboard test error:', error);
  } finally {
    await pool.end();
  }
}

testAdminDashboard();
