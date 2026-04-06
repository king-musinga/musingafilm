// Shared utility functions for movie data and localStorage operations

// View tracking utilities
export const incrementMovieView = (movieId: string) => {
  try {
    const viewData = JSON.parse(localStorage.getItem("movieViews") || "{}");
    viewData[movieId] = (viewData[movieId] || 0) + 1;
    localStorage.setItem("movieViews", JSON.stringify(viewData));
    // Trigger event for other components to update
    window.dispatchEvent(new CustomEvent("movieView:updated", { detail: { movieId, views: viewData[movieId] } }));
  } catch (error) {
    console.error("Failed to increment movie view:", error);
  }
};

export const getMovieViews = (movieId: string): number => {
  try {
    const viewData = JSON.parse(localStorage.getItem("movieViews") || "{}");
    return viewData[movieId] || 0;
  } catch {
    return 0;
  }
};

// Thumbnail utilities
export const getCustomThumbnail = (movieId: string): string | null => {
  try {
    const customThumbnails = JSON.parse(localStorage.getItem("customThumbnails") || "{}");
    return customThumbnails[movieId] || null;
  } catch {
    return null;
  }
};

export const uploadCustomThumbnail = (movieId: string, imageUrl: string) => {
  try {
    const customThumbnails = JSON.parse(localStorage.getItem("customThumbnails") || "{}");
    customThumbnails[movieId] = imageUrl;
    localStorage.setItem("customThumbnails", JSON.stringify(customThumbnails));
    // Trigger event to update thumbnails
    window.dispatchEvent(new CustomEvent("thumbnail:uploaded", { detail: { movieId, imageUrl } }));
    return true;
  } catch (error) {
    console.error("Failed to upload custom thumbnail:", error);
    return false;
  }
};

export const removeCustomThumbnail = (movieId: string) => {
  try {
    const customThumbnails = JSON.parse(localStorage.getItem("customThumbnails") || "{}");
    delete customThumbnails[movieId];
    localStorage.setItem("customThumbnails", JSON.stringify(customThumbnails));
    // Trigger event to update thumbnails
    window.dispatchEvent(new CustomEvent("thumbnail:removed", { detail: { movieId } }));
    return true;
  } catch (error) {
    console.error("Failed to remove custom thumbnail:", error);
    return false;
  }
};

// Movie thumbnail generation
export const generateMovieThumbnail = (movie: any, index: number, API_BASE: string) => {
  // Check for custom uploaded thumbnail first
  const customThumbnail = getCustomThumbnail(String(movie.id));
  if (customThumbnail) {
    return customThumbnail;
  }
  
  // Use original poster URL if available
  if (movie.posterUrl) {
    return `${API_BASE}${movie.posterUrl}`;
  }
  
  const category = (movie.category || "").toLowerCase();
  const title = movie.title || "movie";
  
  // Professional African streaming platform movie poster themes
  const categoryThumbnails: Record<string, string[]> = {
    "action": [
      `https://picsum.photos/seed/${title}-african-action-hero-portrait/400/600.jpg`,
      `https://picsum.photos/seed/${title}-african-warrior-closeup/400/600.jpg`,
      `https://picsum.photos/seed/${title}-african-actor-intense/400/600.jpg`,
      `https://picsum.photos/seed/${title}-african-hero-portrait/400/600.jpg`,
      `https://picsum.photos/seed/${title}-african-action-star/400/600.jpg`,
    ],
    "drama": [
      `https://picsum.photos/seed/${title}-african-drama-emotional/400/600.jpg`,
      `https://picsum.photos/seed/${title}-african-family-story/400/600.jpg`,
      `https://picsum.photos/seed/${title}-african-cultural-drama/400/600.jpg`,
      `https://picsum.photos/seed/${title}-african-traditional-tale/400/600.jpg`,
      `https://picsum.photos/seed/${title}-african-community-drama/400/600.jpg`,
    ],
    "comedy": [
      `https://picsum.photos/seed/${title}-african-comedy-funny/400/600.jpg`,
      `https://picsum.photos/seed/${title}-african-humor-joy/400/600.jpg`,
      `https://picsum.photos/seed/${title}-african-comedy-show/400/600.jpg`,
      `https://picsum.photos/seed/${title}-african-laughter-fun/400/600.jpg`,
      `https://picsum.photos/seed/${title}-african-comedy-club/400/600.jpg`,
    ],
    "romance": [
      `https://picsum.photos/seed/${title}-african-romance-love/400/600.jpg`,
      `https://picsum.photos/seed/${title}-african-couple-romantic/400/600.jpg`,
      `https://picsum.photos/seed/${title}-african-love-story/400/600.jpg`,
      `https://picsum.photos/seed/${title}-african-romance-drama/400/600.jpg`,
      `https://picsum.photos/seed/${title}-african-relationship/400/600.jpg`,
    ],
    "thriller": [
      `https://picsum.photos/seed/${title}-african-thriller-suspense/400/600.jpg`,
      `https://picsum.photos/seed/${title}-african-mystery-dark/400/600.jpg`,
      `https://picsum.photos/seed/${title}-african-crime-thriller/400/600.jpg`,
      `https://picsum.photos/seed/${title}-african-suspense-drama/400/600.jpg`,
      `https://picsum.photos/seed/${title}-african-psychological/400/600.jpg`,
    ],
    "documentary": [
      `https://picsum.photos/seed/${title}-african-documentary-real/400/600.jpg`,
      `https://picsum.photos/seed/${title}-african-culture-doc/400/600.jpg`,
      `https://picsum.photos/seed/${title}-african-history-film/400/600.jpg`,
      `https://picsum.photos/seed/${title}-african-wildlife-doc/400/600.jpg`,
      `https://picsum.photos/seed/${title}-african-society-documentary/400/600.jpg`,
    ],
    "horror": [
      `https://picsum.photos/seed/${title}-african-horror-scary/400/600.jpg`,
      `https://picsum.photos/seed/${title}-african-supernatural/400/600.jpg`,
      `https://picsum.photos/seed/${title}-african-dark-folklore/400/600.jpg`,
      `https://picsum.photos/seed/${title}-african-horror-mystery/400/600.jpg`,
      `https://picsum.photos/seed/${title}-african-scary-story/400/600.jpg`,
    ],
    "default": [
      `https://picsum.photos/seed/${title}-african-cinema/400/600.jpg`,
      `https://picsum.photos/seed/${title}-african-movie/400/600.jpg`,
      `https://picsum.photos/seed/${title}-african-film/400/600.jpg`,
      `https://picsum.photos/seed/${title}-african-cinema-poster/400/600.jpg`,
      `https://picsum.photos/seed/${title}-african-movie-poster/400/600.jpg`,
    ]
  };
  
  const thumbnails = categoryThumbnails[category] || categoryThumbnails["default"];
  return thumbnails[index % thumbnails.length];
};

// Smart movie categorization and metadata extraction utilities

// Keywords for different categories
const categoryKeywords = {
  action: ['fight', 'battle', 'war', 'explosion', 'gun', 'weapon', 'hero', 'save', 'mission', 'revenge', 'combat'],
  comedy: ['funny', 'laugh', 'joke', 'humor', 'comedy', 'hilarious', 'romantic comedy', 'satire', 'parody'],
  drama: ['drama', 'emotional', 'family', 'relationship', 'love', 'heart', 'life', 'story', 'journey'],
  horror: ['horror', 'scary', 'terror', 'fear', 'ghost', 'monster', 'killer', 'death', 'blood', 'scream'],
  romance: ['love', 'romance', 'romantic', 'heart', 'relationship', 'couple', 'wedding', 'kiss', 'passion'],
  thriller: ['thriller', 'suspense', 'mystery', 'detective', 'crime', 'murder', 'investigation', 'psychological'],
  'sci-fi': ['space', 'future', 'alien', 'robot', 'technology', 'science', 'time travel', 'galaxy', 'planet'],
  documentary: ['documentary', 'real', 'true story', 'history', 'biography', 'nature', 'wildlife', 'education']
};

// Auto-categorize movie based on title and description
export const autoCategorizeMovie = (title: string, description: string = ''): string => {
  const text = `${title} ${description}`.toLowerCase();
  
  // Score each category based on keyword matches
  const categoryScores: Record<string, number> = {};
  
  Object.entries(categoryKeywords).forEach(([category, keywords]) => {
    let score = 0;
    keywords.forEach(keyword => {
      if (text.includes(keyword)) {
        score += 1;
      }
    });
    categoryScores[category] = score;
  });
  
  // Find category with highest score
  let bestCategory = 'drama'; // default
  let highestScore = 0;
  
  Object.entries(categoryScores).forEach(([category, score]) => {
    if (score > highestScore) {
      highestScore = score;
      bestCategory = category;
    }
  });
  
  // If no keywords match, return default
  return highestScore > 0 ? bestCategory : 'drama';
};

// Extract duration from text (e.g., "2h 30min" -> minutes)
export const extractDuration = (durationText: string): number | null => {
  if (!durationText) return null;
  
  const text = durationText.toLowerCase();
  let totalMinutes = 0;
  
  // Extract hours
  const hourMatch = text.match(/(\d+)\s*h/);
  if (hourMatch) {
    totalMinutes += parseInt(hourMatch[1]) * 60;
  }
  
  // Extract minutes
  const minuteMatch = text.match(/(\d+)\s*min/);
  if (minuteMatch) {
    totalMinutes += parseInt(minuteMatch[1]);
  }
  
  return totalMinutes > 0 ? totalMinutes : null;
};

// Validate and normalize rating
export const normalizeRating = (rating: string | number): number => {
  const numRating = typeof rating === 'string' ? parseFloat(rating) : rating;
  
  if (isNaN(numRating)) return 0;
  
  // Clamp between 0 and 10
  return Math.max(0, Math.min(10, numRating));
};

// Generate movie suggestions based on title
export const generateMovieSuggestions = (title: string): {
  category: string;
  rating: number;
  duration: string;
} => {
  const category = autoCategorizeMovie(title);
  
  // Suggest rating based on category (just for fun)
  const categoryRatings: Record<string, number> = {
    action: 7.5,
    comedy: 7.0,
    drama: 8.0,
    horror: 6.5,
    romance: 7.2,
    thriller: 7.8,
    'sci-fi': 7.6,
    documentary: 8.2
  };
  
  // Suggest duration based on category
  const categoryDurations: Record<string, string> = {
    action: '2h 15min',
    comedy: '1h 45min',
    drama: '2h 00min',
    horror: '1h 35min',
    romance: '1h 50min',
    thriller: '2h 05min',
    'sci-fi': '2h 20min',
    documentary: '1h 30min'
  };
  
  return {
    category,
    rating: categoryRatings[category] || 7.0,
    duration: categoryDurations[category] || '2h 00min'
  };
};

// Validate file types
export const validateFileType = (file: File, allowedTypes: string[]): boolean => {
  return allowedTypes.some(type => file.type.startsWith(type));
};

// Format file size
export const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 Bytes';
  
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

// Extract year from title if present
export const extractYearFromTitle = (title: string): string | null => {
  const yearMatch = title.match(/\((\d{4})\)|\b(19|20)\d{2}\b/);
  return yearMatch ? (yearMatch[1] || yearMatch[2]) : null;
};

// Validate URL format
export const isValidUrl = (url: string): boolean => {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
};

// Check if URL is accessible (basic check)
export const checkUrlAccessibility = async (url: string): Promise<boolean> => {
  try {
    const response = await fetch(url, { method: 'HEAD' });
    return response.ok;
  } catch {
    return false;
  }
};

// Get file extension from URL
export const getFileExtensionFromUrl = (url: string): string => {
  try {
    const urlObj = new URL(url);
    const pathname = urlObj.pathname;
    return pathname.split('.').pop() || '';
  } catch {
    return '';
  }
};
