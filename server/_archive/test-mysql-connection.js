const mysql = require('mysql2');

const connection = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: '',
  database: 'musingafilm'
});

console.log('Testing MySQL connection...');

connection.connect((err) => {
  if (err) {
    console.log('❌ MySQL Connection Failed:', err.message);
    process.exit(1);
  } else {
    console.log('✅ MySQL Connected Successfully');
    
    // Check if movies table exists and has data
    connection.query('SELECT COUNT(*) as count FROM movies', (err, results) => {
      if (err) {
        console.log('❌ Movies Query Failed:', err.message);
      } else {
        console.log('✅ Movies in Database:', results[0].count);
        
        if (results[0].count === 0) {
          console.log('⚠️  Database is empty - adding sample movies...');
          
          // Add sample movies
          const sampleMovies = [
            {
              title: 'Sample Movie 1',
              description: 'A test movie',
              poster_url: 'http://example.com/poster1.jpg',
              video_url: 'http://example.com/video1.mp4',
              category: 'Action',
              release_date: '2024-01-01'
            },
            {
              title: 'Sample Movie 2', 
              description: 'Another test movie',
              poster_url: 'http://example.com/poster2.jpg',
              video_url: 'http://example.com/video2.mp4',
              category: 'Comedy',
              release_date: '2024-01-02'
            }
          ];
          
          connection.query('INSERT INTO movies SET ?', sampleMovies[0], (err) => {
            if (err) {
              console.log('❌ Failed to add sample movie:', err.message);
            } else {
              console.log('✅ Added sample movie to database');
            }
            connection.end();
          });
        } else {
          console.log('✅ Database has movies - ready to display');
          connection.end();
        }
      }
    });
  }
});
