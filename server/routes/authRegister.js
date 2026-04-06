// server/routes/authRegister.js
import express from "express";
import bcrypt from "bcryptjs";
import { pool } from "../connection.js";

const router = express.Router();

async function createNotification({ title, message, type = "info" }) {
  try {
    await pool.query(
      "INSERT INTO notifications (title, message, type, is_read, created_at) VALUES (?, ?, ?, 0, NOW())",
      [String(title || "").slice(0, 255), String(message || ""), type]
    );
  } catch (e) {
    console.error("createNotification failed:", e);
  }
}

/**
 * @route   POST /users/register
 * @desc    Register a new user
 * @access  Public
 */
router.post("/register", async (req, res) => {
  const { name, email, password } = req.body;

  // Validate required fields
  if (!name || !email || !password) {
    return res.status(400).json({ message: "All fields are required" });
  }

  try {
    // Check if email already exists
    const [existing] = await pool.query(
      "SELECT id FROM users WHERE email = ?",
      [email]
    );

    if (existing.length > 0) {
      return res.status(409).json({ message: "Email already registered" });
    }

    // Hash the password securely
    const hashedPassword = await bcrypt.hash(password, 10);

    // Insert new user into the database
    await pool.query(
      "INSERT INTO users (username, name, email, password_hash, role) VALUES (?, ?, ?, ?, 'user')",
      [name, name, email, hashedPassword]
    );

    await createNotification({
      title: "New user registered",
      message: `A new user account was created: ${name} (${email}).`,
      type: "info",
    });

    return res.status(201).json({ message: "Account created successfully" });
  } catch (err) {
    console.error("🔥 Registration error:", err);
    return res.status(500).json({ message: "Server error" });
  }
});

export default router;
