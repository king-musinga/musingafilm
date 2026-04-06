import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import 'dotenv/config';

const pool = mysql.createPool({
  host: 'localhost',
  port: 3306,
  user: 'root',
  password: '',
  database: 'musingafilm'
});

async function addAdminUser() {
  try {
    console.log('Adding admin user...');
    
    // Check if admin user already exists
    const [existingUsers] = await pool.query('SELECT * FROM users WHERE email = ?', ['admin@musingafilm.com']);
    
    if (existingUsers.length > 0) {
      console.log('Admin user already exists!');
      console.table(existingUsers);
      return;
    }
    
    // Hash password
    const password = 'admin123';
    const hashedPassword = await bcrypt.hash(password, 10);
    
    // Insert admin user
    const [result] = await pool.query(`
      INSERT INTO users (name, email, password_hash, role, created_at)
      VALUES (?, ?, ?, ?, NOW())
    `, [
      'Admin User',
      'admin@musingafilm.com',
      hashedPassword,
      'admin'
    ]);
    
    console.log('✓ Admin user created successfully!');
    console.log('Email: admin@musingafilm.com');
    console.log('Password: admin123');
    console.log('User ID:', result.insertId);
    
    // Show all users
    const [allUsers] = await pool.query('SELECT id, name, email, role, created_at FROM users');
    console.log('\nAll users in database:');
    console.table(allUsers);
    
  } catch (error) {
    console.error('Error adding admin user:', error);
  } finally {
    await pool.end();
  }
}

addAdminUser();
