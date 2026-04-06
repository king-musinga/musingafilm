// Centralized API configuration - Updated: 2025-03-25
export const API_BASE = "http://localhost:4001";
export const API_ENDPOINTS = {
  movies: `${API_BASE}/api/movies`,
  movie: (id: string | number) => `${API_BASE}/api/movies/${id}`,
  moviesByCategory: (category: string) => `${API_BASE}/api/movies/category/${category}`,
  notifications: `${API_BASE}/api/notifications`,
  health: `${API_BASE}/api/health`,
  upload: `${API_BASE}/api/upload`,
  adminStats: `${API_BASE}/api/admin/dashboard/stats`,
  adminMovies: `${API_BASE}/api/admin/movies`,
  deleteMovie: (id: string | number) => `${API_BASE}/api/admin/movies/${id}`,
  comments: (movieId: string | number) => `${API_BASE}/api/movies/${movieId}/comments`,
  postComment: (movieId: string | number) => `${API_BASE}/api/movies/${movieId}/comments`,
  /** User ratings (1–5). Rewrites: /movies/... → /api/movies/... */
  movieRating: (id: string | number) => `${API_BASE}/movies/${id}/rating`,
  movieRatingsBatch: (ids: string) =>
    `${API_BASE}/movies/ratings?ids=${encodeURIComponent(ids)}`,
};
