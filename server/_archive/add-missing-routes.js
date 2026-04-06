const fs = require('fs');

// Read current index.js
const indexPath = './index.js';
let content = fs.readFileSync(indexPath, 'utf8');

// Find where to insert the routes (before server startup)
const routesSection = `
// 🎬 MOVIES API
app.get('/movies', async (req, res) => {
  try {
    const [movies] = await pool.query('SELECT * FROM movies ORDER BY created_at DESC');
    res.json(movies);
  } catch (error) {
    console.error('Error fetching movies:', error);
    res.status(500).json({ error: 'Failed to fetch movies' });
  }
});

// 🔔 NOTIFICATIONS API
app.get('/notifications', async (req, res) => {
  try {
    const [notifications] = await pool.query('SELECT * FROM notifications ORDER BY created_at DESC');
    res.json(notifications);
  } catch (error) {
    console.error('Error fetching notifications:', error);
    res.status(500).json({ error: 'Failed to fetch notifications' });
  }
});

app.get('/notifications/unread-count', async (req, res) => {
  try {
    const [result] = await pool.query('SELECT COUNT(*) as count FROM notifications WHERE is_read = 0');
    res.json({ count: result[0].count });
  } catch (error) {
    console.error('Error fetching unread count:', error);
    res.status(500).json({ error: 'Failed to fetch unread count' });
  }
});

// 📂 CATEGORIES API
app.get('/categories', async (req, res) => {
  try {
    const [categories] = await pool.query('SELECT DISTINCT category FROM movies WHERE category IS NOT NULL ORDER BY category');
    res.json(categories.map(c => c.category));
  } catch (error) {
    console.error('Error fetching categories:', error);
    res.status(500).json({ error: 'Failed to fetch categories' });
  }
});

`;

// Insert routes before server startup
const serverStartIndex = content.indexOf('// 🚀 SERVER STARTUP');
if (serverStartIndex !== -1) {
  content = content.slice(0, serverStartIndex) + routesSection + '\n' + content.slice(serverStartIndex);
  
  // Write back to file
  fs.writeFileSync(indexPath, content);
  console.log('✅ Added missing API routes to index.js');
  console.log('🎬 /movies');
  console.log('🔔 /notifications');
  console.log('🔔 /notifications/unread-count');
  console.log('📂 /categories');
} else {
  console.log('❌ Could not find server startup section');
}
