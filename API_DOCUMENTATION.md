# API Documentation for MusingaFilm Admin Dashboard

## Base URL
`http://localhost:8081`

## Authentication Endpoints

### POST /admin/auth/login
Login admin user and return JWT token.

**Request Body:**
```json
{
  "email": "admin@example.com",
  "password": "password123"
}
```

**Response:**
```json
{
  "token": "jwt_token_here",
  "user": {
    "id": 1,
    "name": "Admin User",
    "email": "admin@example.com"
  }
}
```

## Admin Dashboard Endpoints (Require Authentication)

### GET /admin/dashboard/stats
Get dashboard statistics.

**Headers:**
```
Authorization: Bearer <token>
```

**Response:**
```json
{
  "totalMovies": 150,
  "totalViews": 12500,
  "totalUsers": 850,
  "recentActivity": 42
}
```

### GET /admin/movies
Get all movies for admin management.

**Headers:**
```
Authorization: Bearer <token>
```

**Response:**
```json
[
  {
    "id": "1",
    "title": "Movie Title",
    "description": "Movie description",
    "posterUrl": "https://example.com/poster.jpg",
    "backdropUrl": "https://example.com/backdrop.jpg",
    "videoUrl": "https://example.com/video.mp4",
    "trailerUrl": "https://example.com/trailer.mp4",
    "rating": 8.5,
    "year": "2024",
    "category": "Action",
    "duration": "2h 30min",
    "createdAt": "2024-01-01T00:00:00Z",
    "views": 1250
  }
]
```

### DELETE /admin/movies/:id
Delete a movie by ID.

**Headers:**
```
Authorization: Bearer <token>
```

**Response:**
```json
{
  "message": "Movie deleted successfully"
}
```

## Public Endpoints

### GET /movies
Get all movies for public viewing.

**Response:**
```json
[
  {
    "id": 1,
    "title": "Movie Title",
    "posterUrl": "/uploads/poster.jpg",
    "backdropUrl": "/uploads/backdrop.jpg",
    "videoUrl": "/uploads/video.mp4",
    "trailerUrl": "/uploads/trailer.mp4",
    "rating": 8.5,
    "year": 2024,
    "category": "Action",
    "duration": "2h 30min"
  }
]
```

### GET /movies/:id
Get single movie details.

### GET /notifications
Get notifications (for header notifications).

**Response:**
```json
[
  {
    "id": "1",
    "title": "New movie added",
    "body": "Check out the latest addition to our catalog",
    "createdAt": "2024-01-01T00:00:00Z"
  }
]
```

## File Upload Structure

For video and image uploads, use the following structure:

- Poster images: `/uploads/posters/`
- Backdrop images: `/uploads/backdrops/`
- Video files: `/uploads/videos/`
- Trailer files: `/uploads/trailers/`

## Database Schema

### Movies Table
```sql
CREATE TABLE movies (
  id INT PRIMARY KEY AUTO_INCREMENT,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  poster_url VARCHAR(500),
  backdrop_url VARCHAR(500),
  video_url VARCHAR(500),
  trailer_url VARCHAR(500),
  rating DECIMAL(3,1) DEFAULT 0,
  year INT,
  category VARCHAR(100),
  duration VARCHAR(50),
  views INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
```

### Users Table
```sql
CREATE TABLE users (
  id INT PRIMARY KEY AUTO_INCREMENT,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,
  role ENUM('admin', 'user') DEFAULT 'user',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);
```

### Views Table (for tracking movie views)
```sql
CREATE TABLE movie_views (
  id INT PRIMARY KEY AUTO_INCREMENT,
  movie_id INT,
  user_id INT NULL,
  viewed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (movie_id) REFERENCES movies(id),
  FOREIGN KEY (user_id) REFERENCES users(id)
);
```

## Frontend Integration

The frontend is configured to connect to `http://localhost:8081` for all API calls. Make sure your backend server is running on this port and CORS is properly configured to allow requests from `http://localhost:8082` (the frontend dev server).

## Admin Dashboard Features

1. **Authentication**: JWT-based authentication for admin users
2. **Dashboard Stats**: Overview of movies, views, users, and activity
3. **Movie Management**: View, edit, and delete movies
4. **Add Movies**: Form to add new movies to the catalog
5. **Real-time Updates**: Using React Query for automatic data refetching

## Accessing the Admin Dashboard

1. Navigate to `http://localhost:8082/login`
2. Login with admin credentials
3. You'll be redirected to `http://localhost:8082/admin/dashboard`

## Security Notes

- All admin endpoints require JWT authentication
- Store JWT tokens in localStorage (as implemented)
- Implement proper password hashing in your backend
- Set up CORS to allow requests from your frontend domain
- Consider implementing rate limiting for sensitive endpoints
