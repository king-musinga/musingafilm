const mysql = require('mysql2');
const fs = require('fs');

console.log('🔧 Professional Database Connection Fix');
console.log('=====================================\n');

// Step 1: Test basic MySQL connection
console.log('Step 1: Testing MySQL connection...');
const basicConnection = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: ''
});

basicConnection.connect((err) => {
  if (err) {
    console.log('❌ MySQL Connection Failed:', err.message);
    console.log('Please ensure MySQL is running in XAMPP Control Panel');
    process.exit(1);
  } else {
    console.log('✅ MySQL Connected Successfully');
    
    // Step 2: Check if database exists
    console.log('\nStep 2: Checking musingafilm database...');
    basicConnection.query('SHOW DATABASES', (err, results) => {
      if (err) {
        console.log('❌ Database Query Failed:', err.message);
        process.exit(1);
      } else {
        const databases = results.map(r => r.Database);
        
        if (!databases.includes('musingafilm')) {
          console.log('❌ musingafilm database not found');
          console.log('Creating musingafilm database...');
          
          basicConnection.query('CREATE DATABASE musingafilm', (err) => {
            if (err) {
              console.log('❌ Database Creation Failed:', err.message);
              process.exit(1);
            } else {
              console.log('✅ Database created successfully');
              setupTables();
            }
          });
        } else {
          console.log('✅ musingafilm database exists');
          setupTables();
        }
      }
    });
  }
});

function setupTables() {
  console.log('\nStep 3: Setting up database tables...');
  
  const connection = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: '',
    database: 'musingafilm'
  });
  
  connection.connect((err) => {
    if (err) {
      console.log('❌ Database Connection Failed:', err.message);
      process.exit(1);
    } else {
      console.log('✅ Connected to musingafilm database');
      
      // Create movies table
      const createMoviesTable = `
        CREATE TABLE IF NOT EXISTS movies (
          id INT AUTO_INCREMENT PRIMARY KEY,
          title VARCHAR(255) NOT NULL,
          category VARCHAR(100),
          description TEXT NULL,
          language VARCHAR(50) NULL DEFAULT 'en',
          country VARCHAR(100) NULL,
          release_year INT,
          rating DECIMAL(2,1),
          duration INT NULL,
          poster_url VARCHAR(500),
          video_url VARCHAR(500),
          video_type ENUM('local', 'embed') NOT NULL DEFAULT 'local',
          season INT NULL,
          director VARCHAR(255) NULL,
          cast TEXT NULL,
          backdrop VARCHAR(500),
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `;
      
      connection.query(createMoviesTable, (err) => {
        if (err) {
          console.log('❌ Movies Table Creation Failed:', err.message);
        } else {
          console.log('✅ Movies table ready');
        }
      });
      
      // Create notifications table
      const createNotificationsTable = `
        CREATE TABLE IF NOT EXISTS notifications (
          id INT AUTO_INCREMENT PRIMARY KEY,
          title VARCHAR(255) NOT NULL,
          message TEXT NOT NULL,
          type ENUM('info', 'success', 'warning', 'error') DEFAULT 'info',
          is_read BOOLEAN DEFAULT FALSE,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `;
      
      connection.query(createNotificationsTable, (err) => {
        if (err) {
          console.log('❌ Notifications Table Creation Failed:', err.message);
        } else {
          console.log('✅ Notifications table ready');
        }
      });
      
      // Check if movies exist and add sample data
      connection.query('SELECT COUNT(*) as count FROM movies', (err, results) => {
        if (err) {
          console.log('❌ Movies Count Query Failed:', err.message);
        } else {
          const movieCount = results[0].count;
          console.log(`✅ Current movies in database: ${movieCount}`);
          
          if (movieCount === 0) {
            console.log('\nStep 4: Adding sample movies...');
            const sampleMovies = [
              {
                title: 'Sample Action Movie',
                category: 'Action',
                description: 'An exciting action movie with thrilling scenes',
                poster_url: 'https://via.placeholder.com/300x450/FF6B6B/FFFFFF?text=Action+Movie',
                video_url: 'https://sample-videos.com/zip/10/mp4/SampleVideo_1280x720_1mb.mp4',
                release_year: 2024,
                rating: 8.5
              },
              {
                title: 'Sample Comedy Movie',
                category: 'Comedy',
                description: 'A hilarious comedy that will make you laugh',
                poster_url: 'https://via.placeholder.com/300x450/4ECDC4/FFFFFF?text=Comedy+Movie',
                video_url: 'https://sample-videos.com/zip/10/mp4/SampleVideo_1280x720_2mb.mp4',
                release_year: 2024,
                rating: 7.8
              },
              {
                title: 'Sample Drama Movie',
                category: 'Drama',
                description: 'A touching drama with emotional storytelling',
                poster_url: 'https://via.placeholder.com/300x450/45B7D1/FFFFFF?text=Drama+Movie',
                video_url: 'https://sample-videos.com/zip/10/mp4/SampleVideo_1280x720_5mb.mp4',
                release_year: 2024,
                rating: 9.2
              }
            ];
            
            let addedCount = 0;
            sampleMovies.forEach((movie, index) => {
              connection.query('INSERT INTO movies SET ?', movie, (err) => {
                if (err) {
                  console.log(`❌ Failed to add movie ${index + 1}:`, err.message);
                } else {
                  addedCount++;
                  console.log(`✅ Added sample movie ${addedCount}/3`);
                  
                  if (addedCount === sampleMovies.length) {
                    console.log('\n✅ All sample movies added successfully');
                    addSampleNotifications();
                  }
                }
              });
            });
          } else {
            console.log('✅ Movies already exist in database');
            addSampleNotifications();
          }
        }
      });
    }
  });
}

function addSampleNotifications() {
  const connection = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: '',
    database: 'musingafilm'
  });
  
  connection.query('SELECT COUNT(*) as count FROM notifications', (err, results) => {
    if (err) {
      console.log('❌ Notifications Count Query Failed:', err.message);
      connection.end();
      return;
    }
    
    const notificationCount = results[0].count;
    console.log(`✅ Current notifications in database: ${notificationCount}`);
    
    if (notificationCount === 0) {
      console.log('\nStep 5: Adding sample notifications...');
      const sampleNotifications = [
        {
          title: 'Welcome to Cinema Hub',
          message: 'Explore our collection of amazing movies',
          type: 'info'
        },
        {
          title: 'New Movies Added',
          message: 'Check out the latest additions to our library',
          type: 'success'
        },
        {
          title: 'System Update',
          message: 'Backend has been updated with new features',
          type: 'info'
        }
      ];
      
      let addedCount = 0;
      sampleNotifications.forEach((notification, index) => {
        connection.query('INSERT INTO notifications SET ?', notification, (err) => {
          if (err) {
            console.log(`❌ Failed to add notification ${index + 1}:`, err.message);
          } else {
            addedCount++;
            console.log(`✅ Added sample notification ${addedCount}/3`);
            
            if (addedCount === sampleNotifications.length) {
              console.log('\n🎉 Database setup completed successfully!');
              console.log('📊 Database Summary:');
              console.log('   - Movies: 3 sample movies added');
              console.log('   - Notifications: 3 sample notifications added');
              console.log('   - Tables: All tables created and ready');
              console.log('\n🚀 You can now restart the backend server');
              connection.end();
            }
          }
        });
      });
    } else {
      console.log('✅ Notifications already exist in database');
      console.log('\n🎉 Database setup completed successfully!');
      console.log('📊 Database Summary:');
      console.log('   - Movies: Existing movies found');
      console.log('   - Notifications: Existing notifications found');
      console.log('   - Tables: All tables ready');
      console.log('\n🚀 You can now restart the backend server');
      connection.end();
    }
  });
}
