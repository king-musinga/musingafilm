const API_BASE_URL = import.meta.env.VITE_API_URL;

export interface Movie {
  id: number;
  title: string;
  category?: string;
  year?: number;
  rating?: number;
  posterUrl?: string;
  videoUrl?: string;
  thumbnail?: string;
  video?: string;
  created_at?: string;
  description?: string;
  director?: string;
  cast?: any[];
  language?: string;
  country?: string;
  duration?: string;
  episodes?: Episode[];
  comments?: Comment[];
}

export interface Episode {
  id?: number;
  title?: string;
  description?: string;
  videoUrl?: string;
  duration?: string;
}

export interface Comment {
  id?: number;
  username?: string;
  text?: string;
  timestamp?: string;
}

export interface Notification {
  id: number;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  is_read: boolean;
  created_at: string;
}

export interface PublicSettings {
  adsEnabled: boolean | null;
  adProvider: string | null;
  adBannerUrl: string | null;
  adVideoUrl: string | null;
  adFrequency: number | null;
}

class ApiService {
  private baseUrl: string;

  constructor() {
    // Default to relative URLs in the browser so Vite's dev proxy can route /api to the backend.
    // Use VITE_API_URL only when you explicitly set it.
    this.baseUrl =
      API_BASE_URL || (typeof window !== "undefined" ? "" : "http://localhost:4001");
  }

  private getAuthHeaders(): Record<string, string> {
    try {
      const token =
        localStorage.getItem("token") ||
        localStorage.getItem("authToken") ||
        localStorage.getItem("auth_token");

      const normalized = typeof token === "string" ? token.trim() : "";
      if (normalized) return { Authorization: `Bearer ${normalized}` };
    } catch {
      // ignore
    }
    return {};
  }

  private async request(endpoint: string, options: RequestInit = {}) {
    const normalizedEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    const url = `${this.baseUrl}/api${normalizedEndpoint}`;
    const method = String(options.method || 'GET').toUpperCase();
    const shouldSetJsonContentType = method !== 'GET' && method !== 'HEAD';
    const config = {
      headers: {
        ...(shouldSetJsonContentType ? { 'Content-Type': 'application/json' } : {}),
        ...this.getAuthHeaders(),
        ...options.headers,
      },
      credentials: options.credentials ?? 'include',
      ...options,
    };

    try {
      const response = await fetch(url, config);
      
      if (!response.ok) {
        throw new Error(`API Error: ${response.status} ${response.statusText}`);
      }
      
      return await response.json();
    } catch (error) {
      console.error('API request failed:', error);
      throw error;
    }
  }

  async getMovies(): Promise<Movie[]> {
    return this.request('/movies');
  }

  async getPublicSettings(): Promise<PublicSettings> {
    return this.request('/settings');
  }

  async getMovie(id: number): Promise<Movie> {
    return this.request(`/movies/${id}`);
  }

  async getCategories(): Promise<string[]> {
    return this.request('/categories');
  }

  async getMoviesByCategory(category: string): Promise<Movie[]> {
    return this.request(`/movies/category/${encodeURIComponent(category)}`);
  }

  async getNotifications(): Promise<Notification[]> {
    return this.request('/notifications');
  }

  async markNotificationAsRead(id: number): Promise<void> {
    return this.request(`/notifications/${id}/read`, {
      method: 'PATCH',
    });
  }

  async markAllNotificationsAsRead(): Promise<void> {
    return this.request('/notifications/read-all', {
      method: 'PATCH',
    });
  }

  async getUnreadNotificationCount(): Promise<{ count: number }> {
    return this.request('/notifications/unread-count');
  }

  async createNotification(title: string, message: string, type: 'info' | 'success' | 'warning' | 'error' = 'info'): Promise<Notification> {
    return this.request('/notifications', {
      method: 'POST',
      body: JSON.stringify({ title, message, type }),
    });
  }

  async searchMovies(query: string): Promise<Movie[]> {
    return this.request(`/movies/suggest?q=${encodeURIComponent(query)}`);
  }

  async getUserProfile(username: string): Promise<any> {
    return this.request(`/profile/${username}`);
  }

  async updateProfile(profileData: {
    full_name?: string;
    bio?: string;
    favorite_genres?: string[];
    avatar_url?: string;
  }): Promise<any> {
    return this.request('/profile', {
      method: 'PUT',
      body: JSON.stringify(profileData),
    });
  }

  async addToWatchlist(movieId: number): Promise<any> {
    return this.request('/watchlist', {
      method: 'POST',
      body: JSON.stringify({ movie_id: movieId }),
    });
  }

  async getWatchlist(): Promise<any[]> {
    return this.request('/watchlist');
  }

  getImageUrl(path?: string): string {
    if (!path) return '/placeholder.svg';
    if (path.startsWith('http')) return path;
    return `${this.baseUrl}${path}`;
  }

  getThumbnailUrl(movie: Movie): string {
    // Try posterUrl first - check if it's already a complete URL (including base64 data)
    if (movie.posterUrl) {
      // If it's already a complete URL or base64 data, return as-is
      if (movie.posterUrl.startsWith('http') || movie.posterUrl.startsWith('data:')) {
        return movie.posterUrl;
      }
      // Otherwise, treat as relative path
      return this.getImageUrl(movie.posterUrl);
    }
    
    // Try thumbnail field
    if (movie.thumbnail) {
      // If it's already a complete URL or base64 data, return as-is
      if (movie.thumbnail.startsWith('http') || movie.thumbnail.startsWith('data:')) {
        return movie.thumbnail;
      }
      // Otherwise, treat as relative path
      return this.getImageUrl(movie.thumbnail);
    }
    
    // Generate a thumbnail based on video filename (assuming same name with different extension)
    if (movie.videoUrl) {
      const videoPath = movie.videoUrl;
      const videoName = videoPath.split('/').pop()?.replace('.mp4', '');
      if (videoName) {
        // Try common thumbnail extensions
        const thumbnailExtensions = ['.jpg', '.jpeg', '.png', '.webp'];
        for (const ext of thumbnailExtensions) {
          const thumbnailPath = `/uploads/${videoName}${ext}`;
          // We can't check if file exists here, but we'll return the path
          return this.getImageUrl(thumbnailPath);
        }
      }
    }
    
    // Fallback to placeholder
    return '/placeholder.svg';
  }

  // Watch progress methods
  async updateWatchProgress(movieId: number, watchedSeconds: number, totalSeconds: number) {
    const response = await fetch(`${API_BASE_URL}/api/watch-progress`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${localStorage.getItem('token')}`,
      },
      body: JSON.stringify({ movieId, watchedSeconds, totalSeconds }),
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to update watch progress');
    }
    return response.json();
  }

  async getWatchProgress() {
    const response = await fetch(`${API_BASE_URL}/api/watch-progress/user`, {
      headers: {
        Authorization: `Bearer ${localStorage.getItem('token')}`,
      },
    });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.message || 'Failed to fetch watch progress');
    }
    return response.json();
  }
}

export const apiService = new ApiService();
export default apiService;
