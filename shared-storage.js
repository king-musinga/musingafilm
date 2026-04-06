// Shared storage for thumbnails across different localhost ports
// This file creates a shared storage mechanism using localStorage events

class SharedThumbnailStorage {
  constructor() {
    this.storageKey = 'customThumbnails';
    this.syncWithOtherPorts();
  }

  // Get custom thumbnails
  getCustomThumbnails() {
    try {
      return JSON.parse(localStorage.getItem(this.storageKey) || "{}");
    } catch {
      return {};
    }
  }

  // Get custom thumbnail for specific movie
  getCustomThumbnail(movieId) {
    const thumbnails = this.getCustomThumbnails();
    return thumbnails[movieId] || null;
  }

  // Set custom thumbnail
  setCustomThumbnail(movieId, imageUrl) {
    try {
      const thumbnails = this.getCustomThumbnails();
      thumbnails[movieId] = imageUrl;
      localStorage.setItem(this.storageKey, JSON.stringify(thumbnails));
      
      // Broadcast to other ports
      this.broadcastChange(movieId, imageUrl);
      return true;
    } catch (error) {
      console.error("Failed to set custom thumbnail:", error);
      return false;
    }
  }

  // Remove custom thumbnail
  removeCustomThumbnail(movieId) {
    try {
      const thumbnails = this.getCustomThumbnails();
      delete thumbnails[movieId];
      localStorage.setItem(this.storageKey, JSON.stringify(thumbnails));
      
      // Broadcast to other ports
      this.broadcastChange(movieId, null);
      return true;
    } catch (error) {
      console.error("Failed to remove custom thumbnail:", error);
      return false;
    }
  }

  // Broadcast changes to other ports using localStorage events
  broadcastChange(movieId, imageUrl) {
    const event = new CustomEvent('thumbnail:changed', {
      detail: { movieId, imageUrl, timestamp: Date.now() }
    });
    window.dispatchEvent(event);

    // Also store in a temporary sync key for cross-port communication
    const syncKey = 'thumbnail_sync_' + Date.now();
    const syncData = {
      movieId,
      imageUrl,
      action: imageUrl ? 'set' : 'remove',
      timestamp: Date.now()
    };
    
    try {
      localStorage.setItem(syncKey, JSON.stringify(syncData));
      // Remove after a short time to avoid clutter
      setTimeout(() => {
        localStorage.removeItem(syncKey);
      }, 1000);
    } catch (error) {
      console.error("Failed to broadcast thumbnail change:", error);
    }
  }

  // Sync with other ports by listening for changes
  syncWithOtherPorts() {
    // Listen for custom events
    window.addEventListener('thumbnail:changed', (event) => {
      const { movieId, imageUrl } = event.detail;
      console.log('Thumbnail changed:', movieId, imageUrl ? 'updated' : 'removed');
    });

    // Listen for storage events from other windows/tabs
    window.addEventListener('storage', (event) => {
      if (event.key && event.key.startsWith('thumbnail_sync_')) {
        try {
          const syncData = JSON.parse(event.newValue || '{}');
          const { movieId, imageUrl, action } = syncData;
          
          if (action === 'set') {
            this.setCustomThumbnail(movieId, imageUrl);
          } else if (action === 'remove') {
            this.removeCustomThumbnail(movieId);
          }
        } catch (error) {
          console.error('Failed to sync thumbnail change:', error);
        }
      }
    });

    // Periodic sync check
    setInterval(() => {
      this.checkForSyncUpdates();
    }, 2000);
  }

  // Check for sync updates from other ports
  checkForSyncUpdates() {
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('thumbnail_sync_')) {
          const syncData = JSON.parse(localStorage.getItem(key) || '{}');
          const { movieId, imageUrl, action, timestamp } = syncData;
          
          // Only process if it's recent (within last 5 seconds)
          if (timestamp && Date.now() - timestamp < 5000) {
            if (action === 'set') {
              this.setCustomThumbnail(movieId, imageUrl);
            } else if (action === 'remove') {
              this.removeCustomThumbnail(movieId);
            }
          }
          
          // Clean up old sync keys
          localStorage.removeItem(key);
        }
      }
    } catch (error) {
      console.error('Failed to check for sync updates:', error);
    }
  }
}

// Export for use in both apps
if (typeof module !== 'undefined' && module.exports) {
  module.exports = SharedThumbnailStorage;
} else {
  window.SharedThumbnailStorage = SharedThumbnailStorage;
}
