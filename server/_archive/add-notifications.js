const mysql = require('mysql2/promise');

async function addSampleNotifications() {
  const pool = mysql.createPool({
    host: 'localhost',
    user: 'root',
    password: '',
    database: 'musingafilm'
  });
  
  try {
    const notifications = [
      { title: 'New Movie Added', message: 'Check out the latest Romance movie now streaming!', type: 'info' },
      { title: 'Trending Update', message: 'Action movies are trending this week', type: 'success' },
      { title: 'System Maintenance', message: 'Scheduled maintenance tonight at 2 AM', type: 'warning' },
      { title: 'Welcome!', message: 'Welcome to MusingaFilm! Explore our collection', type: 'info' }
    ];
    
    for (const notification of notifications) {
      await pool.query(
        'INSERT INTO notifications (title, message, type, is_read) VALUES (?, ?, ?, 0)',
        [notification.title, notification.message, notification.type]
      );
    }
    
    console.log('Sample notifications added successfully');
  } catch (error) {
    console.error('Error adding notifications:', error);
  } finally {
    await pool.end();
  }
}

addSampleNotifications();
