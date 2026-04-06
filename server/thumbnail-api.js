// Simple API endpoint for managing custom thumbnails
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const router = express.Router();

// File to store thumbnail mappings
const THUMBNAILS_FILE = path.join(__dirname, 'custom-thumbnails.json');

// Initialize thumbnails file if it doesn't exist
if (!fs.existsSync(THUMBNAILS_FILE)) {
  fs.writeFileSync(THUMBNAILS_FILE, '{}');
}

// Get all custom thumbnails
router.get('/thumbnails', (req, res) => {
  try {
    const data = fs.readFileSync(THUMBNAILS_FILE, 'utf8');
    res.json(JSON.parse(data));
  } catch (error) {
    console.error('Error reading thumbnails:', error);
    res.json({});
  }
});

// Get thumbnail for specific movie
router.get('/thumbnails/:movieId', (req, res) => {
  try {
    const data = fs.readFileSync(THUMBNAILS_FILE, 'utf8');
    const thumbnails = JSON.parse(data);
    const thumbnail = thumbnails[req.params.movieId];
    
    if (thumbnail) {
      res.json({ thumbnail });
    } else {
      res.status(404).json({ error: 'Thumbnail not found' });
    }
  } catch (error) {
    console.error('Error reading thumbnail:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Upload/set thumbnail for movie
router.post('/thumbnails/:movieId', (req, res) => {
  try {
    const { imageUrl } = req.body;
    
    if (!imageUrl) {
      return res.status(400).json({ error: 'Image URL is required' });
    }

    const data = fs.readFileSync(THUMBNAILS_FILE, 'utf8');
    const thumbnails = JSON.parse(data);
    
    thumbnails[req.params.movieId] = imageUrl;
    
    fs.writeFileSync(THUMBNAILS_FILE, JSON.stringify(thumbnails, null, 2));
    
    // Broadcast change via WebSocket if available
    if (req.app.locals.broadcastThumbnailChange) {
      req.app.locals.broadcastThumbnailChange(req.params.movieId, imageUrl);
    }
    
    res.json({ success: true, movieId: req.params.movieId, imageUrl });
  } catch (error) {
    console.error('Error saving thumbnail:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Remove thumbnail for movie
router.delete('/thumbnails/:movieId', (req, res) => {
  try {
    const data = fs.readFileSync(THUMBNAILS_FILE, 'utf8');
    const thumbnails = JSON.parse(data);
    
    if (thumbnails[req.params.movieId]) {
      delete thumbnails[req.params.movieId];
      fs.writeFileSync(THUMBNAILS_FILE, JSON.stringify(thumbnails, null, 2));
      
      // Broadcast change via WebSocket if available
      if (req.app.locals.broadcastThumbnailChange) {
        req.app.locals.broadcastThumbnailChange(req.params.movieId, null);
      }
      
      res.json({ success: true, movieId: req.params.movieId });
    } else {
      res.status(404).json({ error: 'Thumbnail not found' });
    }
  } catch (error) {
    console.error('Error removing thumbnail:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

export default router;
