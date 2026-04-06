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

async function checkAndCreateUser() {
  let connection;
  try {
    console.log("🔍 Checking existing user account...");
    
    // Connect to database
    connection = await mysql.createConnection({
      host: DB_HOST,
      port: Number(DB_PORT || 3306),
      user: DB_USER,
      password: DB_PASSWORD || "",
      database: DB_NAME,
    });
    
    // Check if user exists
    const [existingUser] = await connection.query(
      "SELECT * FROM users WHERE email = 'musingafim@gmail.com'"
    );
    
    if (existingUser.length === 0) {
      console.log("❌ User musingafim@gmail.com not found");
      
      // Create the user
      const hashedPassword = await bcrypt.hash("Th079011r", 10);
      
      await connection.query(
        "INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)",
        ['musingafim', 'musingafim@gmail.com', hashedPassword, 'user']
      );
      
      console.log("✅ User musingafim@gmail.com created:");
      console.log("   Email: musingafim@gmail.com");
      console.log("   Password: Th079011r");
      console.log("   Role: user");
    } else {
      console.log("✅ User musingafim@gmail.com already exists");
      console.log("   User ID:", existingUser[0].id);
      console.log("   Name:", existingUser[0].name);
      console.log("   Role:", existingUser[0].role);
    }
    
    // Test password verification
    const testPassword = await bcrypt.compare("Th079011r", existingUser[0]?.password || '');
    console.log("🔐 Password verification test:", testPassword ? "✅ PASS" : "❌ FAIL");
    
  } catch (error) {
    console.error("❌ User check failed:", error);
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}

checkAndCreateUser();
