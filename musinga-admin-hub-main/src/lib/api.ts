const API_BASE_URL = 'http://localhost:4001/api';

// JWT token storage for fallback when session fails
const TOKEN_KEY = 'admin_token_jwt';

export interface LoginCredentials {

  email?: string;

  username?: string;

  password: string;

}

export interface Notification {
  id: number;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'error';
  is_read: boolean;
  created_at: string;
}



export interface User {

  id: number;

  name: string;

  email: string;

  role: string;

  created_at: string;

  avatarUrl?: string | null;

}



export interface LoginResponse {

  message: string;

  token?: string;

  user: User;

}



export interface DashboardStats {

  users: number;

  movies: number;

  views24h: number;

  revenue30d: number;

}



export interface Movie {

  id: number;

  title: string;

  category: string;

  year: number;

  rating: number;

  posterUrl: string;

  videoUrl: string;

  videoType: 'local' | 'embed';

  season?: number | null;

  description?: string | null;

  language?: string;

  country?: string | null;

  duration?: number | null;

  created_at: string;

}



export interface PaginatedResponse<T> {

  items: T[];

  total: number;

  page: number;

  limit: number;

}



class Api {

  setToken(token: string) {
    localStorage.setItem(TOKEN_KEY, token);
  }

  async uploadAdminAvatar(image: File): Promise<{ success: boolean; avatarUrl: string }> {
    const form = new FormData();
    form.append("image", image);
    return this.request("/admin/profile/avatar", {
      method: "POST",
      body: form,
      headers: {},
    });
  }

  getToken(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  }

  clearToken() {
    localStorage.removeItem(TOKEN_KEY);
  }



  private async request(endpoint: string, options: RequestInit = {}) {

    let normalizedEndpoint = endpoint;
    if (normalizedEndpoint.startsWith('/api/')) {
      normalizedEndpoint = normalizedEndpoint.slice(4);
    }

    let url = `${API_BASE_URL}${normalizedEndpoint}`;

    if (!options.method || options.method === 'GET') {

      const separator = endpoint.includes('?') ? '&' : '?';

      url = `${url}${separator}_t=${Date.now()}`;

    }
    const headers: HeadersInit = {

      'Cache-Control': 'no-cache',

      ...options.headers,

    };

    // Add JWT token as fallback when available
    const token = this.getToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }


    if (!(options.body instanceof FormData)) {

      headers['Content-Type'] = 'application/json';

    }
    const response = await fetch(url, {

      ...options,

      headers,

      credentials: 'include',

    });



    if (!response.ok) {

      const contentType = response.headers.get('content-type') || '';
      let errorPayload: any = null;
      try {
        if (contentType.includes('application/json')) {
          errorPayload = await response.json();
        } else {
          const text = await response.text();
          errorPayload = text ? { message: text } : null;
        }
      } catch {
        errorPayload = null;
      }

      const messageFromServer =
        errorPayload && typeof errorPayload === 'object'
          ? (errorPayload.message as string) || JSON.stringify(errorPayload)
          : null;

      throw new Error(messageFromServer || `HTTP ${response.status}`);

    }



    return response.json();

  }



  async login(credentials: LoginCredentials): Promise<LoginResponse> {

    const response = await this.request('/auth/login', {

      method: 'POST',

      body: JSON.stringify(credentials),

    });

    // Persist token so admin endpoints remain authorized even if the session cookie
    // is not available (or the backend restarts and session is lost).
    if (response?.token && typeof response.token === "string") {
      this.setToken(response.token);
    }

    return response;

  }



  async logout(): Promise<void> {

    try {

      await this.request('/auth/logout', { method: 'POST' });

    } finally {
      // Clear JWT token on logout (fallback)
      this.clearToken();
    }

  }



  async getCurrentUser(): Promise<{ authenticated: boolean; user: User | null }> {

    return this.request('/auth/me');

  }



  async getDashboardStats(): Promise<DashboardStats> {

    return this.request('/admin/stats');

  }



  async getMovies(params: { limit?: number; page?: number; search?: string } = {}): Promise<PaginatedResponse<Movie>> {

    const searchParams = new URLSearchParams();

    if (params.limit) searchParams.append('limit', params.limit.toString());

    if (params.page) searchParams.append('page', params.page.toString());

    if (params.search) searchParams.append('search', params.search);

    const query = searchParams.toString();

    return this.request(`/admin/movies${query ? `?${query}` : ''}`);

  }



  async createMovie(formData: FormData): Promise<Movie> {

    return this.request('/admin/movies', {

      method: 'POST',

      body: formData,

      headers: {},

    });

  }



  async updateMovie(

    movieId: number,

    payload: {
      title?: string;
      category?: string;
      year?: number;
      rating?: number;
      posterUrl?: string;
      videoType?: 'local' | 'embed';
      videoUrl?: string;
      season?: number | null;
      description?: string | null;
      language?: string;
      country?: string | null;
      duration?: number | null;
      deleteLocal?: boolean;
    }

  ): Promise<Movie> {

    return this.request(`/admin/movies/${movieId}`, {

      method: 'PUT',

      body: JSON.stringify(payload),

    });

  }



  async deleteMovie(movieId: number): Promise<void> {

    return this.request(`/admin/movies/${movieId}`, {

      method: 'DELETE',

    });

  }



  async getUsers(params: { limit?: number; page?: number; search?: string } = {}): Promise<PaginatedResponse<User>> {

    const searchParams = new URLSearchParams();

    if (params.limit) searchParams.append('limit', params.limit.toString());

    if (params.page) searchParams.append('page', params.page.toString());

    if (params.search) searchParams.append('search', params.search);

    const query = searchParams.toString();

    return this.request(`/admin/users${query ? `?${query}` : ''}`);

  }



  async deleteUser(userId: number): Promise<void> {

    return this.request(`/admin/users/${userId}`, {

      method: 'DELETE',

    });

  }



  async getSettings(): Promise<any> {

    return this.request('/admin/settings');

  }



  async updateSettings(settings: Record<string, any>): Promise<{ success: boolean }> {

    return this.request('/admin/settings', {

      method: 'PUT',

      body: JSON.stringify(settings),

    });

  }



  async getCategories(): Promise<Array<{ id: string; name: string; count: number }>> {

    return this.request('/admin/categories');

  }



  async createCategory(payload: { name: string }): Promise<{ success: boolean; category: { id: string; name: string } }> {

    return this.request('/admin/categories', {

      method: 'POST',

      body: JSON.stringify(payload),

    });

  }



  async updateCategory(

    categoryId: string,

    payload: { name: string }

  ): Promise<{ success: boolean; category: { id: string; name: string } }> {

    return this.request(`/admin/categories/${encodeURIComponent(categoryId)}`, {

      method: 'PUT',

      body: JSON.stringify(payload),

    });

  }



  async deleteCategory(categoryId: string): Promise<{ success: boolean }> {

    return this.request(`/admin/categories/${encodeURIComponent(categoryId)}`, {

      method: 'DELETE',

    });

  }



  async getAnalytics(): Promise<any> {

    return this.request('/admin/analytics');

  }



  async getAnalyticsTest(): Promise<any> {

    return this.request('/admin/analytics-test');

  }

  async getNotifications(): Promise<Notification[]> {

    return this.request('/notifications');

  }

  async getUnreadNotificationsCount(): Promise<{ count: number }> {

    return this.request('/notifications/unread-count');

  }

  async markNotificationRead(notificationId: number): Promise<{ success: boolean }> {

    return this.request(`/notifications/${notificationId}/read`, {

      method: 'PATCH',

    });

  }



  async markAllNotificationsRead(): Promise<{ success: boolean }> {

    return this.request('/notifications/read-all', {

      method: 'PATCH',

    });

  }

}



export const api = new Api();

