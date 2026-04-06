import fs from "fs";
import path from "path";

// This script is SAFE by default: it MOVES files into _archive.
// To delete permanently, run: node cleanup-unused-files.js --delete

const serverDir = process.cwd();
const archiveDir = path.join(serverDir, "_archive");
const shouldDelete = process.argv.includes("--delete");

const keepExact = new Set([
  ".env",
  "package.json",
  "package-lock.json",
  "index.js",
  "connection.js",
  "thumbnail-api.js",
  "custom-thumbnails.json",
]);

const keepDirs = new Set(["routes", "middleware", "utils", "uploads", "node_modules", "db", "_archive"]);

function isCandidate(fileName) {
  if (keepExact.has(fileName)) return false;
  if (fileName.endsWith(".md")) return false;
  if (fileName.endsWith(".sql")) return false; // keep SQL migrations by default

  // Common diagnostic/test scripts
  const patterns = [
    /^test-.*\.js$/i,
    /^check-.*\.js$/i,
    /^debug-.*\.js$/i,
    /^fix-.*\.js$/i,
    /^add-.*\.js$/i,
    /^quick-.*\.js$/i,
    /^smart-.*\.js$/i,
    /^enhanced-.*\.js$/i,
    /^update-.*\.js$/i,
    /^migrate-.*\.js$/i,
    /^create-.*\.js$/i,
  ];

  return patterns.some((re) => re.test(fileName));
}

function ensureArchiveDir() {
  if (!fs.existsSync(archiveDir)) fs.mkdirSync(archiveDir, { recursive: true });
}

function moveOrDelete(fullPath, fileName) {
  if (shouldDelete) {
    fs.unlinkSync(fullPath);
    console.log(`🗑️  deleted: ${fileName}`);
    return;
  }

  ensureArchiveDir();
  const dest = path.join(archiveDir, fileName);
  fs.renameSync(fullPath, dest);
  console.log(`📦 moved to _archive: ${fileName}`);
}

const entries = fs.readdirSync(serverDir, { withFileTypes: true });

for (const ent of entries) {
  if (ent.isDirectory()) {
    if (keepDirs.has(ent.name)) continue;
    // Don't touch unknown directories automatically
    continue;
  }

  const fileName = ent.name;
  if (!isCandidate(fileName)) continue;

  const fullPath = path.join(serverDir, fileName);
  moveOrDelete(fullPath, fileName);
}

console.log(shouldDelete ? "✅ Cleanup complete (deleted)" : "✅ Cleanup complete (moved to _archive)");
