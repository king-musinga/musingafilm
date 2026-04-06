import fs from 'fs';
import path from 'path';

const uploadsDir = path.join(process.cwd(), 'uploads');

console.log('🔍 Analyzing uploads folder...\n');

// Check if uploads directory exists
if (!fs.existsSync(uploadsDir)) {
  console.log('❌ Uploads directory does not exist');
  process.exit(1);
}

console.log('✅ Uploads directory exists');

// Check directory permissions
try {
  fs.accessSync(uploadsDir, fs.constants.R_OK | fs.constants.W_OK);
  console.log('✅ Uploads directory has proper permissions');
} catch (error) {
  console.log('❌ Uploads directory permission error:', error);
}

// Get all files
const files = fs.readdirSync(uploadsDir);
console.log(`📁 Total files: ${files.length}`);

// Analyze files
const issues = [];
const fileStats = {
  mp4: 0,
  jpg: 0,
  other: 0,
  duplicates: [],
  veryLongNames: [],
  specialChars: []
};

files.forEach(file => {
  const filePath = path.join(uploadsDir, file);
  const stats = fs.statSync(filePath);
  
  // Check if it's a file (not directory)
  if (!stats.isFile()) {
    console.log(`⚠️  Not a file: ${file}`);
    return;
  }
  
  // Check file extension
  const ext = path.extname(file).toLowerCase();
  if (ext === '.mp4') {
    fileStats.mp4++;
  } else if (ext === '.jpg' || ext === '.jpeg') {
    fileStats.jpg++;
  } else {
    fileStats.other++;
  }
  
  // Check for very long filenames
  if (file.length > 100) {
    fileStats.veryLongNames.push(file);
  }
  
  // Check for special characters that might cause issues
  if (/[^a-zA-Z0-9.\-_]/.test(file)) {
    fileStats.specialChars.push(file);
  }
  
  // Check for potential duplicates (same base name)
  const baseName = file.replace(/\d{13}-\d{9}-/, '').replace(/\.[^.]+$/, '');
  if (!fileStats.duplicates[baseName]) {
    fileStats.duplicates[baseName] = [];
  }
  fileStats.duplicates[baseName].push(file);
});

// Report findings
console.log('\n📊 File Statistics:');
console.log(`   MP4 files: ${fileStats.mp4}`);
console.log(`   JPG files: ${fileStats.jpg}`);
console.log(`   Other files: ${fileStats.other}`);

// Check for duplicates
Object.entries(fileStats.duplicates).forEach(([baseName, files]) => {
  if (files.length > 1) {
    console.log(`\n⚠️  Potential duplicates for "${baseName}":`);
    files.forEach(f => console.log(`   - ${f}`));
    issues.push('duplicate_files');
  }
});

// Check for very long filenames
if (fileStats.veryLongNames.length > 0) {
  console.log('\n⚠️  Very long filenames:');
  fileStats.veryLongNames.forEach(f => console.log(`   - ${f} (${f.length} chars)`));
  issues.push('long_filenames');
}

// Check for special characters
if (fileStats.specialChars.length > 0) {
  console.log('\n⚠️  Files with special characters:');
  fileStats.specialChars.forEach(f => console.log(`   - ${f}`));
  issues.push('special_characters');
}

// Check total size
let totalSize = 0;
files.forEach(file => {
  const filePath = path.join(uploadsDir, file);
  const stats = fs.statSync(filePath);
  totalSize += stats.size;
});

const totalSizeMB = (totalSize / (1024 * 1024)).toFixed(2);
console.log(`\n💾 Total size: ${totalSizeMB} MB`);

// Summary
console.log('\n📋 Summary:');
if (issues.length === 0) {
  console.log('✅ No issues found with uploads folder');
} else {
  console.log('⚠️  Issues found:', issues.join(', '));
  console.log('\n💡 Recommendations:');
  if (issues.includes('duplicate_files')) {
    console.log('   - Remove duplicate files to save space');
  }
  if (issues.includes('long_filenames')) {
    console.log('   - Consider shorter filenames');
  }
  if (issues.includes('special_characters')) {
    console.log('   - Rename files with special characters');
  }
}

// Test a few specific files that were mentioned in errors
const testFiles = [
  '1767881272746-80906548-BAD_INFLUENCER_S01E01.mp4',
  '1765808158538-208983835-Nazal_2_Cartoon_2025.mp4'
];

console.log('\n🧪 Testing specific files:');
testFiles.forEach(file => {
  const filePath = path.join(uploadsDir, file);
  if (fs.existsSync(filePath)) {
    const stats = fs.statSync(filePath);
    console.log(`✅ ${file} - ${stats.size} bytes`);
  } else {
    console.log(`❌ ${file} - NOT FOUND`);
  }
});
