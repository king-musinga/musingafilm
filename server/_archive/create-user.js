import mysql from "mysql2/promise";
import bcrypt from "bcryptjs";
import "dotenv/config";

const {
  DB_HOST,
  DB_PORT,
  DB_USER,
  DB_PASSWORD,
  DB_NAME,
} = process.env;

async function setupDatabase() {
  let connection;
  try {
    console.log("🔧 Setting up database and admin user...");
    
    // Create connection without database first
    connection = await mysql.createConnection({
      host: DB_HOST,
      port: Number(DB_PORT || 3306),
      user: DB_USER,
      password: DB_PASSWORD || "",
    });
    
    // Create database if not exists
    await connection.query(`CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\``);
    console.log(`✅ Database '${DB_NAME}' created or already exists`);
    
    // Close connection and reconnect to the database
    await connection.end();
    connection = await mysql.createConnection({
      host: DB_HOST,
      port: Number(DB_PORT || 3306),
      user: DB_USER,
      password: DB_PASSWORD || "",
      database: DB_NAME,
    });
    
    // Create users table if not exists
    await connection.query(`
      CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        username VARCHAR(50) UNIQUE NOT NULL,
        email VARCHAR(100) UNIQUE NOT NULL,
        password_hash VARCHAR(255) NOT NULL,
        full_name VARCHAR(100),
        avatar_url VARCHAR(500),
        bio TEXT,
        favorite_genres JSON,
        watchlist JSON,
        watched_movies JSON,
        preferences JSON,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);
    console.log("✅ Users table created or already exists");
    
    // Check existing table structure
    const [tableStructure] = await connection.query("DESCRIBE users");
    console.log("📋 Existing users table structure:", tableStructure.map(col => col.Field));
    
    // Check if admin user exists (using correct column name)
    const [existingAdmin] = await connection.query(
      "SELECT * FROM users WHERE name = 'admin'"
    );
    
    if (existingAdmin.length === 0) {
      // Create admin user with password 'admin123' (using correct column names)
      const hashedPassword = await bcrypt.hash("admin123", 10);
      
      await connection.query(
        "INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)",
        ['admin', 'admin@musingafilm.com', hashedPassword, 'admin']
      );
      
      console.log("✅ Admin user created:");
      console.log("   Username: admin");
      console.log("   Email: admin@musingafilm.com");
      console.log("   Password: admin123");
    } else {
      console.log("✅ Admin user already exists");
    }
    
    console.log("🎉 Database setup complete!");
    
  } catch (error) {
    console.error("❌ Database setup failed:", error);
    process.exit(1);
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}

setupDatabase();