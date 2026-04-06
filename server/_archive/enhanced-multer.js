import multer from "multer";
import path from "path";
import fs from "fs";

const uploadsDir = path.join(process.cwd(), "uploads");

// 🛡️ ENHANCED MULTER CONFIGURATION
const enhancedStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    try {
      // Ensure uploads directory exists
      if (!fs.existsSync(uploadsDir)) {
        fs.mkdirSync(uploadsDir, { recursive: true });
        console.log("✅ Created uploads directory in Multer");
      }
      
      console.log(`📁 Multer uploading: ${file.originalname} -> ${uploadsDir}`);
      cb(null, uploadsDir);
    } catch (error) {
      console.error("❌ Multer destination error:", error);
      cb(error);
    }
  },
  
  filename: (req, file, cb) => {
    try {
      // Enhanced filename sanitization
      const originalName = file.originalname;
      const ext = path.extname(originalName).toLowerCase();
      const baseName = originalName.replace(ext, '').replace(/[^a-zA-Z0-9._-]/g, "_");
      
      // Generate unique filename with timestamp and random
      const timestamp = Date.now();
      const random = Math.round(Math.random() * 1e9);
      const uniqueName = `${timestamp}-${random}-${baseName}${ext}`;
      
      console.log(`📝 Generated filename: ${uniqueName}`);
      console.log(`   Original: ${originalName}`);
      console.log(`   Base: ${baseName}`);
      console.log(`   Extension: ${ext}`);
      
      cb(null, uniqueName);
    } catch (error) {
      console.error("❌ Multer filename error:", error);
      cb(error);
    }
  }
});

// 📋 FILE FILTERS
const fileFilter = (req, file, cb) => {
  try {
    // Allowed file types
    const allowedVideoTypes = ['.mp4', '.webm', '.ogg', '.m3u8', '.mov', '.avi', '.mkv'];
    const allowedImageTypes = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp'];
    const allowedTypes = [...allowedVideoTypes, ...allowedImageTypes];
    
    const ext = path.extname(file.originalname).toLowerCase();
    
    if (allowedTypes.includes(ext)) {
      console.log(`✅ File allowed: ${file.originalname} (${ext})`);
      cb(null, true);
    } else {
      console.log(`❌ File rejected: ${file.originalname} (${ext})`);
      cb(new Error(`File type ${ext} not allowed. Allowed types: ${allowedTypes.join(', ')}`), false);
    }
  } catch (error) {
    console.error("❌ File filter error:", error);
    cb(error);
  }
};

// 🚀 ENHANCED MULTER INSTANCE
const enhancedUpload = multer({
  storage: enhancedStorage,
  fileFilter: fileFilter,
  limits: {
    fileSize: 2 * 1024 * 1024 * 1024, // 2GB
    fieldSize: 2 * 1024 * 1024 * 1024, // 2GB
    fields: 20, // Max 20 fields
    files: 10, // Max 10 files
  }
});

// 📝 LOGGING MIDDLEWARE
enhancedUpload.use((req, res, next) => {
  console.log(`📤 Upload request received: ${req.method} ${req.originalUrl}`);
  console.log(`📋 Headers:`, req.headers);
  next();
});

export { enhancedUpload, enhancedStorage, fileFilter };
