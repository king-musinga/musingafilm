import { pool } from './connection.js';

// Test the API endpoint directly
const app = express();
app.get('/test-movies', async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT id, title, poster_url, video_url FROM movies LIMIT 5');
    res.json(rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.listen(3001, () => {
  console.log('Test server running on port 3001');
  console.log('Visit http://localhost:3001/test-movies to see movie data');
});
