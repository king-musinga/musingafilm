// Smart URL processing utilities for movie uploads

// URL type interface
interface UrlType {
  type: string;
  platform: string;
  urlType: string;
  isDirectLink: boolean;
}

// Validation result interface
interface ValidationResult {
  isValid: boolean;
  type: string;
  platform: string;
  urlType: string;
  isDirectLink: boolean;
}

// Metadata interface
interface VideoMetadata {
  duration?: string;
  format?: string;
  size?: string;
}

// Batch processing result interface
interface BatchProcessResult {
  url: string;
  validation: ValidationResult;
  metadata: VideoMetadata;
  status: 'pending' | 'processing' | 'completed' | 'error';
  error?: string;
}

// Detect if URL is from common hosting platforms
export function detectUrlType(url: string): UrlType {
  if (url.includes('google.com/drive')) return { type: 'gdrive', platform: 'Google Drive', urlType: 'sharing', isDirectLink: false };
  if (url.includes('dropbox.com')) return { type: 'dropbox', platform: 'Dropbox', urlType: 'sharing', isDirectLink: false };
  if (url.includes('onedrive.live')) return { type: 'onedrive', platform: 'OneDrive', urlType: 'sharing', isDirectLink: false };
  if (url.includes('mega.nz')) return { type: 'mega', platform: 'MEGA', urlType: 'sharing', isDirectLink: false };
  if (url.includes('mediafire.com')) return { type: 'mediafire', platform: 'MediaFire', urlType: 'sharing', isDirectLink: false };
  if (url.includes('pcloud')) return { type: 'pcloud', platform: 'pCloud', urlType: 'sharing', isDirectLink: false };
  return { type: 'direct', platform: 'Direct Link', urlType: 'direct', isDirectLink: true };
}

// Convert sharing URLs to direct download URLs
export function convertSharingUrl(url: string): string {
  // Google Drive conversion
  if (url.includes('drive.google.com')) {
    const fileId = url.split('/file/d/')[1]?.split('/')[0];
    if (fileId) {
      return `https://drive.google.com/uc?export=download&id=${fileId}`;
    }
  }
  
  // Dropbox conversion
  if (url.includes('dropbox.com/s/')) {
    return url.replace('?dl=0', '?dl=1');
  }
  
  // OneDrive conversion
  if (url.includes('onedrive.live')) {
    return url.replace('?download=1', '?download=1');
  }
  
  return url;
}

// Extract video metadata from URL
export async function extractVideoMetadata(url: string): Promise<VideoMetadata> {
  try {
    // This would require server-side processing or head requests
    // For now, return basic info based on URL patterns
    const extension = url.split('.').pop()?.toLowerCase();
    
    let format = 'unknown';
    if (['mp4', 'webm', 'avi', 'mov', 'mkv'].includes(extension || '')) {
      format = extension?.toUpperCase() || 'MP4';
    }
    
    return {
      format,
      // Note: Duration and size would need server-side processing
    };
  } catch {
    return { format: 'unknown' };
  }
}

// Smart URL validation for movie uploads
export function validateMovieUrl(url: string): ValidationResult {
  const urlType = detectUrlType(url);
  
  // Basic URL format check
  try {
    new URL(url);
  } catch {
    return { isValid: false, type: 'unknown', platform: 'Unknown', urlType: 'unknown', isDirectLink: false };
  }
  
  // Check for video/image extensions
  const videoExtensions = ['mp4', 'webm', 'avi', 'mov', 'mkv'];
  const imageExtensions = ['jpg', 'jpeg', 'png', 'gif', 'webp'];
  
  const extension = url.split('.').pop()?.toLowerCase();
  const isVideo = videoExtensions.includes(extension || '');
  const isImage = imageExtensions.includes(extension || '');
  
  return {
    isValid: true,
    type: isVideo ? 'video' : (isImage ? 'image' : 'unknown'),
    platform: urlType.platform,
    urlType: urlType.urlType,
    isDirectLink: urlType.isDirectLink
  };
}

// Generate optimized poster URL if needed
export function generatePosterUrl(title: string): string {
  const cleanTitle = title.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
  return `https://picsum.photos/seed/${cleanTitle}-movie-poster/400/600.jpg`;
}

// Batch URL processor for multiple uploads
export class BatchUrlProcessor {
  private urls: string[] = [];
  private results: BatchProcessResult[] = [];
  
  addUrl(url: string) {
    this.urls.push(url);
  }
  
  async processAll(): Promise<BatchProcessResult[]> {
    this.results = [];
    
    for (const url of this.urls) {
      try {
        const validation = validateMovieUrl(url);
        const metadata = await extractVideoMetadata(url);
        
        this.results.push({
          url,
          validation,
          metadata,
          status: 'pending'
        });
      } catch (error) {
        this.results.push({
          url,
          validation: { isValid: false, type: 'unknown', platform: 'Unknown', urlType: 'unknown', isDirectLink: false },
          metadata: { format: 'unknown' },
          status: 'error',
          error: error.message
        });
      }
    }
    
    return this.results;
  }
}

// Smart URL suggestions based on movie title
export function generateUrlSuggestions(title: string): string[] {
  const cleanTitle = title.toLowerCase();
  const suggestions: string[] = [];
  
  // Generate possible direct URLs based on common patterns
  if (cleanTitle.includes('avengers')) {
    suggestions.push('https://example.com/marvel-movies/avengers.mp4');
  }
  
  return suggestions;
}

// Get platform from URL for display purposes
export function getPlatformFromUrl(url: string): string {
  const urlType = detectUrlType(url);
  return urlType.platform || 'Direct Link';
}
