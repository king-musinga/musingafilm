import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Film, Plus, Edit, Trash2, Users, Play, Eye, Star, TrendingUp, Upload, X, FileVideo, ImageIcon, Sparkles, Settings } from "lucide-react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { API_BASE } from "@/config/api";
import AdminSocialMediaSettings from "@/components/AdminSocialMediaSettings";
import { autoCategorizeMovie, generateMovieSuggestions, extractYearFromTitle, validateFileType, formatFileSize, isValidUrl, validateMovieUrl, convertSharingUrl, generatePosterUrl, getPlatformFromUrl } from "@/utils/movieUtils";

interface Movie {
  id: string;
  title: string;
  description?: string;
  posterUrl: string;
  backdropUrl?: string;
  videoUrl?: string;
  trailerUrl?: string;
  rating: number;
  year: string;
  category?: string;
  duration?: string;
  createdAt?: string;
  views?: number;
}

interface DashboardStats {
  totalMovies: number;
  totalViews: number;
  totalUsers: number;
  recentActivity: number;
}

const AdminDashboard = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [selectedMovie, setSelectedMovie] = useState<Movie | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  
  // Form state for adding/editing movies
  const [formData, setFormData] = useState({
    title: '',
    year: '',
    category: '',
    rating: '',
    duration: '',
    posterUrl: '',
    backdropUrl: '',
    videoUrl: '',
    trailerUrl: '',
    description: ''
  });
  
  // File upload state
  const [files, setFiles] = useState({
    poster: null as File | null,
    backdrop: null as File | null,
    video: null as File | null,
    trailer: null as File | null
  });
  
  const [uploadProgress, setUploadProgress] = useState({
    poster: 0,
    backdrop: 0,
    video: 0,
    trailer: 0
  });
  
  const [isUploading, setIsUploading] = useState(false);

  // Check authentication
  useEffect(() => {
    const token = localStorage.getItem("authToken");
    if (!token) {
      navigate("/login");
      return;
    }
    setIsAuthenticated(true);
  }, [navigate]);

  // Fetch dashboard stats
  const { data: stats, isLoading: statsLoading } = useQuery<DashboardStats>({
    queryKey: ["admin-stats"],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/admin/dashboard/stats`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("authToken")}`,
        },
      });
      if (!res.ok) throw new Error("Failed to fetch stats");
      return res.json();
    },
    enabled: isAuthenticated,
  });

  // Fetch movies
  const { data: movies = [], isLoading: moviesLoading, error: moviesError } = useQuery<Movie[]>({
    queryKey: ["admin-movies"],
    queryFn: async () => {
      const res = await fetch(`${API_BASE}/admin/movies`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("authToken")}`,
        },
      });
      if (!res.ok) throw new Error("Failed to fetch movies");
      return res.json();
    },
    enabled: isAuthenticated,
  });

  // Add movie mutation
  const addMovieMutation = useMutation({
    mutationFn: async (movieData: FormData) => {
      const res = await fetch(`${API_BASE}/admin/movies`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${localStorage.getItem("authToken")}`,
        },
        body: movieData,
      });
      if (!res.ok) throw new Error("Failed to add movie");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-movies"] });
      queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
      toast("Movie added successfully");
      // Reset form
      setFormData({
        title: '',
        year: '',
        category: '',
        rating: '',
        duration: '',
        posterUrl: '',
        backdropUrl: '',
        videoUrl: '',
        trailerUrl: '',
        description: ''
      });
      setFiles({
        poster: null,
        backdrop: null,
        video: null,
        trailer: null
      });
    },
    onError: () => {
      toast("Failed to add movie");
    },
  });
  
  // File upload handler
  const handleFileUpload = async (file: File, type: 'poster' | 'backdrop' | 'video' | 'trailer') => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('type', type);
    
    try {
      setUploadProgress(prev => ({ ...prev, [type]: 10 }));
      
      const xhr = new XMLHttpRequest();
      
      // Progress tracking
      xhr.upload.addEventListener('progress', (e) => {
        if (e.lengthComputable) {
          const progress = Math.round((e.loaded / e.total) * 100);
          setUploadProgress(prev => ({ ...prev, [type]: progress }));
        }
      });
      
      const uploadPromise = new Promise<string>((resolve, reject) => {
        xhr.onload = () => {
          if (xhr.status === 200) {
            const response = JSON.parse(xhr.responseText);
            resolve(response.url);
          } else {
            reject(new Error('Upload failed'));
          }
        };
        xhr.onerror = () => reject(new Error('Upload failed'));
      });
      
      xhr.open('POST', `${API_BASE}/admin/upload`);
      xhr.setRequestHeader('Authorization', `Bearer ${localStorage.getItem("authToken")}`);
      xhr.send(formData);
      
      const url = await uploadPromise;
      setUploadProgress(prev => ({ ...prev, [type]: 0 }));
      return url;
    } catch (error) {
      setUploadProgress(prev => ({ ...prev, [type]: 0 }));
      throw error;
    }
  };
  
  // Form submission handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsUploading(true);
    
    try {
      const movieFormData = new FormData();
      
      // Add form fields
      Object.entries(formData).forEach(([key, value]) => {
        if (value) movieFormData.append(key, value);
      });

      if (!files.video && formData.videoUrl) {
        movieFormData.set('videoType', 'embed');
      }
      
      // Upload files and get URLs
      if (files.poster) {
        const posterUrl = await handleFileUpload(files.poster, 'poster');
        movieFormData.set('posterUrl', posterUrl);
      }
      
      if (files.backdrop) {
        const backdropUrl = await handleFileUpload(files.backdrop, 'backdrop');
        movieFormData.set('backdropUrl', backdropUrl);
      }
      
      if (files.video) {
        const videoUrl = await handleFileUpload(files.video, 'video');
        movieFormData.set('videoUrl', videoUrl);
      }
      
      if (files.trailer) {
        const trailerUrl = await handleFileUpload(files.trailer, 'trailer');
        movieFormData.set('trailerUrl', trailerUrl);
      }
      
      await addMovieMutation.mutateAsync(movieFormData);
    } catch (error) {
      console.error('Upload error:', error);
      toast('Failed to upload movie');
    } finally {
      setIsUploading(false);
    }
  };
  
  // Handle file selection with validation
  const handleFileSelect = (file: File | null, type: 'poster' | 'backdrop' | 'video' | 'trailer') => {
    if (file) {
      // Validate file type
      const allowedTypes = {
        poster: ['image/'],
        backdrop: ['image/'],
        video: ['video/'],
        trailer: ['video/']
      };
      
      if (!validateFileType(file, allowedTypes[type])) {
        toast(`Invalid file type. Please select a ${type.includes('video') ? 'video' : 'image'} file.`);
        return;
      }
      
      // Check file size (2GB limit)
      if (file.size > 2 * 1024 * 1024 * 1024) {
        toast('File size exceeds 2GB limit.');
        return;
      }
    }
    
    setFiles(prev => ({ ...prev, [type]: file }));
  };
  
  // Handle form input changes with enhanced URL validation
  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    
    // Enhanced URL validation with smart processing
    if (field.includes('Url') && value) {
      const validation = validateMovieUrl(value);
      
      if (!validation.isValid) {
        toast(`Invalid ${validation.type} URL: ${validation.urlType || 'Direct link'}`);
        return;
      }
      
      // Auto-process sharing URLs to direct download URLs
      if (validation.isDirectLink && validation.platform) {
        const directUrl = convertSharingUrl(value);
        if (directUrl !== value) {
          setFormData(prev => ({ ...prev, [field]: directUrl }));
          toast(`Converted to direct download URL`);
        }
      }
      
      // Auto-generate poster if missing and video URL provided
      if (field === 'videoUrl' && value && !formData.posterUrl) {
        const title = formData.title || 'Unknown Movie';
        const posterUrl = generatePosterUrl(title);
        setFormData(prev => ({ ...prev, posterUrl }));
        toast('Auto-generated poster URL');
      }
      
      // Validate file types
      if (field.includes('Url') && value && !value.includes('http')) {
        toast('Please enter a valid HTTP/HTTPS URL');
        return;
      }
      
    // Auto-categorize when title or description changes
    if (field === 'title' || field === 'description') {
      const newTitle = field === 'title' ? value : formData.title;
      const newDescription = field === 'description' ? value : formData.description;
      
      if (newTitle) {
        const suggestions = generateMovieSuggestions(newTitle);
        
        // Only auto-fill if category is not already set
        if (!formData.category) {
          setFormData(prev => ({ ...prev, category: suggestions.category }));
        }
        
        // Only auto-fill if rating is not already set
        if (!formData.rating) {
          setFormData(prev => ({ ...prev, rating: suggestions.rating.toString() }));
        }
        
        // Only auto-fill if duration is not already set
        if (!formData.duration) {
          setFormData(prev => ({ ...prev, duration: suggestions.duration }));
        }
        
        // Extract year from title if not already set
        if (!formData.year) {
          const extractedYear = extractYearFromTitle(newTitle);
          if (extractedYear) {
            setFormData(prev => ({ ...prev, year: extractedYear }));
          }
        }
      }
    };
  };
  
  // Smart suggestions button
  const applySmartSuggestions = () => {
    if (formData.title) {
      const suggestions = generateMovieSuggestions(formData.title);
      setFormData(prev => ({
        ...prev,
        category: suggestions.category,
        rating: suggestions.rating.toString(),
        duration: suggestions.duration
      }));
      
      const extractedYear = extractYearFromTitle(formData.title);
      if (extractedYear) {
        setFormData(prev => ({ ...prev, year: extractedYear }));
      }
      
      toast('Smart suggestions applied!');
    }
  };
  
  // Delete movie mutation
  const deleteMovieMutation = useMutation({
    mutationFn: async (movieId: string) => {
      const res = await fetch(`${API_BASE}/admin/movies/${movieId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${localStorage.getItem("authToken")}`,
        },
      });
      if (!res.ok) throw new Error("Failed to delete movie");
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-movies"] });
      queryClient.invalidateQueries({ queryKey: ["admin-stats"] });
      toast("Movie deleted successfully");
    },
    onError: () => {
      toast("Failed to delete movie");
    },
  });

  if (!isAuthenticated) {
    return <div>Loading...</div>;
  }

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <img 
              src="/favicon.svg" 
              alt="MusingaFilm Logo" 
              className="w-8 h-8"
            />
            <div>
              <h1 className="text-3xl font-bold">MusingaFilm Admin</h1>
              <p className="text-muted-foreground">Manage your movie streaming platform</p>
            </div>
          </div>
          <Button onClick={() => navigate("/")}>
            View Site
          </Button>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Movies</CardTitle>
                <Film className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats?.totalMovies || 0}</div>
                <p className="text-xs text-muted-foreground">In your catalog</p>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Total Views</CardTitle>
                <Play className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats?.totalViews || 0}</div>
                <p className="text-xs text-muted-foreground">All time views</p>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
          >
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Users</CardTitle>
                <Users className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats?.totalUsers || 0}</div>
                <p className="text-xs text-muted-foreground">Registered users</p>
              </CardContent>
            </Card>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
          >
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">Activity</CardTitle>
                <TrendingUp className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{stats?.recentActivity || 0}</div>
                <p className="text-xs text-muted-foreground">Last 24 hours</p>
              </CardContent>
            </Card>
          </motion.div>
        </div>

        {/* Movies Management */}
        <Tabs defaultValue="movies" className="space-y-4">
          <TabsList>
            <TabsTrigger value="movies">Movies</TabsTrigger>
            <TabsTrigger value="add-movie">Add Movie</TabsTrigger>
            <TabsTrigger value="settings" className="gap-2">
              <Settings className="w-4 h-4" />
              Settings
            </TabsTrigger>
          </TabsList>

          <TabsContent value="movies" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Movies Management</CardTitle>
                <CardDescription>Manage your movie catalog</CardDescription>
              </CardHeader>
              <CardContent>
                {moviesLoading ? (
                  <div className="text-center py-8">Loading movies...</div>
                ) : moviesError ? (
                  <div className="text-center py-8 text-destructive">
                    Failed to load movies
                  </div>
                ) : (
                  <div className="space-y-4">
                    {movies.map((movie) => (
                      <motion.div
                        key={movie.id}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        className="flex items-center justify-between p-4 border rounded-lg"
                      >
                        <div className="flex items-center space-x-4">
                          <img
                            src={movie.posterUrl}
                            alt={movie.title}
                            className="w-16 h-24 object-cover rounded"
                          />
                          <div>
                            <h3 className="font-semibold">{movie.title}</h3>
                            <p className="text-sm text-muted-foreground">
                              {movie.year} • {movie.category}
                            </p>
                            <div className="flex items-center space-x-2 mt-1">
                              <Badge variant="secondary">
                                <Star className="h-3 w-3 mr-1" />
                                {movie.rating}
                              </Badge>
                              <Badge variant="outline">
                                <Eye className="h-3 w-3 mr-1" />
                                {movie.views || 0}
                              </Badge>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setSelectedMovie(movie);
                              setIsEditing(true);
                            }}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => {
                              if (confirm(`Delete "${movie.title}"?`)) {
                                deleteMovieMutation.mutate(movie.id);
                              }
                            }}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="add-movie" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Add New Movie</CardTitle>
                <CardDescription>Add a new movie to your catalog with smart upload features</CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSubmit} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="title" className="text-base font-medium">Title</Label>
                      <div className="flex space-x-2">
                        <Input 
                          id="title" 
                          placeholder="Movie title" 
                          value={formData.title}
                          onChange={(e) => handleInputChange('title', e.target.value)}
                          className="flex-1"
                          required
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={applySmartSuggestions}
                          disabled={!formData.title}
                          title="Apply smart suggestions based on title"
                        >
                          <Sparkles className="h-4 w-4" />
                        </Button>
                      </div>
                      {formData.title && (
                        <div className="mt-2 text-xs text-muted-foreground">
                          <p>AI-suggested category: <strong>{autoCategorizeMovie(formData.title)}</strong></p>
                          <p>Smart features enabled for this title</p>
                          {formData.title.includes("http") && (
                            <p>
                              URL detected: <strong>{formData.title}</strong>
                              <br />
                              Platform: <strong>{getPlatformFromUrl(formData.title)}</strong>
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="year">Year</Label>
                      <Input 
                        id="year" 
                        placeholder="2024" 
                        value={formData.year}
                        onChange={(e) => handleInputChange('year', e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="category">Category</Label>
                      <Select value={formData.category} onValueChange={(value) => handleInputChange('category', value)}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select category" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="action">Action</SelectItem>
                          <SelectItem value="comedy">Comedy</SelectItem>
                          <SelectItem value="drama">Drama</SelectItem>
                          <SelectItem value="horror">Horror</SelectItem>
                          <SelectItem value="indian">Indian</SelectItem>
                          <SelectItem value="romance">Romance</SelectItem>
                          <SelectItem value="thriller">Thriller</SelectItem>
                          <SelectItem value="sci-fi">Sci-Fi</SelectItem>
                          <SelectItem value="documentary">Documentary</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="rating">Rating</Label>
                      <Input 
                        id="rating" 
                        placeholder="8.5" 
                        type="number" 
                        step="0.1" 
                        min="0" 
                        max="10" 
                        value={formData.rating}
                        onChange={(e) => handleInputChange('rating', e.target.value)}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="duration">Duration</Label>
                      <Input 
                        id="duration" 
                        placeholder="2h 30min" 
                        value={formData.duration}
                        onChange={(e) => handleInputChange('duration', e.target.value)}
                      />
                    </div>
                  </div>
                  
                  {/* URL Upload Section - Primary Method */}
                  <div className="space-y-4">
                    <div className="flex items-center space-x-2 mb-4">
                      <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                        <Upload className="h-4 w-4 text-blue-600" />
                      </div>
                      <div>
                        <h3 className="text-lg font-semibold">Upload via URL (Recommended)</h3>
                        <p className="text-sm text-muted-foreground">Add movies using direct links to video files and images</p>
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label htmlFor="videoUrl" className="text-base font-medium">Movie Video URL *</Label>
                        <Input 
                          id="videoUrl" 
                          placeholder="https://example.com/movie.mp4" 
                          value={formData.videoUrl}
                          onChange={(e) => handleInputChange('videoUrl', e.target.value)}
                          className="h-11"
                        />
                        <p className="text-xs text-muted-foreground">Direct link to video file (MP4, WebM, etc.)</p>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="posterUrl" className="text-base font-medium">Poster URL *</Label>
                        <Input 
                          id="posterUrl" 
                          placeholder="https://example.com/poster.jpg" 
                          value={formData.posterUrl}
                          onChange={(e) => handleInputChange('posterUrl', e.target.value)}
                          className="h-11"
                        />
                        <p className="text-xs text-muted-foreground">Direct link to poster image</p>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="backdropUrl" className="text-base font-medium">Backdrop URL (Optional)</Label>
                        <Input 
                          id="backdropUrl" 
                          placeholder="https://example.com/backdrop.jpg" 
                          value={formData.backdropUrl}
                          onChange={(e) => handleInputChange('backdropUrl', e.target.value)}
                          className="h-11"
                        />
                        <p className="text-xs text-muted-foreground">Background image for movie page</p>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="trailerUrl" className="text-base font-medium">Trailer URL (Optional)</Label>
                        <Input 
                          id="trailerUrl" 
                          placeholder="https://example.com/trailer.mp4" 
                          value={formData.trailerUrl}
                          onChange={(e) => handleInputChange('trailerUrl', e.target.value)}
                          className="h-11"
                        />
                        <p className="text-xs text-muted-foreground">Link to movie trailer</p>
                      </div>
                    </div>
                    
                    {/* URL Tips */}
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                      <h4 className="font-medium text-blue-900 mb-2">💡 URL Upload Tips</h4>
                      <ul className="text-sm text-blue-800 space-y-1">
                        <li>• Use direct links to files (not streaming pages)</li>
                        <li>• Supported: Google Drive, Dropbox, OneDrive direct links</li>
                        <li>• Make sure links are publicly accessible</li>
                        <li>• Video formats: MP4, WebM, AVI, MOV</li>
                        <li>• Image formats: JPG, PNG, GIF, WebP</li>
                      </ul>
                    </div>
                  </div>
                  
                  {/* Local File Upload Section - Secondary */}
                  <div className="border-t pt-6">
                    <div className="flex items-center space-x-2 mb-4">
                      <div className="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center">
                        <FileVideo className="h-4 w-4 text-gray-600" />
                      </div>
                      <div>
                        <h3 className="text-lg font-semibold">Or Upload Local Files</h3>
                        <p className="text-sm text-muted-foreground">Upload files directly from your computer</p>
                      </div>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Poster Upload */}
                    <div className="space-y-2">
                      <Label htmlFor="poster">Movie Poster</Label>
                      <div className="border-2 border-dashed border-gray-300 rounded-lg p-4">
                        {files.poster ? (
                          <div className="space-y-2">
                            <div className="relative">
                              <img 
                                src={URL.createObjectURL(files.poster)} 
                                alt="Poster preview" 
                                className="w-full h-48 object-cover rounded"
                              />
                              <Button
                                type="button"
                                variant="destructive"
                                size="sm"
                                className="absolute top-2 right-2"
                                onClick={() => handleFileSelect(null, 'poster')}
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            </div>
                            <p className="text-sm text-gray-600">{files.poster.name}</p>
                            {uploadProgress.poster > 0 && uploadProgress.poster < 100 && (
                              <div className="w-full bg-gray-200 rounded-full h-2">
                                <div 
                                  className="bg-blue-600 h-2 rounded-full transition-all"
                                  style={{ width: `${uploadProgress.poster}%` }}
                                />
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="text-center">
                            <ImageIcon className="mx-auto h-12 w-12 text-gray-400" />
                            <div className="mt-2">
                              <label htmlFor="poster-upload" className="cursor-pointer">
                                <span className="mt-2 block text-sm font-medium text-gray-900">
                                  Click to upload poster
                                </span>
                                <input 
                                  id="poster-upload" 
                                  name="poster-upload" 
                                  type="file" 
                                  className="sr-only"
                                  accept="image/*"
                                  onChange={(e) => handleFileSelect(e.target.files?.[0] || null, 'poster')}
                                />
                              </label>
                              <p className="mt-1 text-xs text-gray-500">PNG, JPG, GIF up to 10MB</p>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                    
                    {/* Backdrop Upload */}
                    <div className="space-y-2">
                      <Label htmlFor="backdrop">Backdrop Image</Label>
                      <div className="border-2 border-dashed border-gray-300 rounded-lg p-4">
                        {files.backdrop ? (
                          <div className="space-y-2">
                            <div className="relative">
                              <img 
                                src={URL.createObjectURL(files.backdrop)} 
                                alt="Backdrop preview" 
                                className="w-full h-48 object-cover rounded"
                              />
                              <Button
                                type="button"
                                variant="destructive"
                                size="sm"
                                className="absolute top-2 right-2"
                                onClick={() => handleFileSelect(null, 'backdrop')}
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            </div>
                            <p className="text-sm text-gray-600">{files.backdrop.name}</p>
                            {uploadProgress.backdrop > 0 && uploadProgress.backdrop < 100 && (
                              <div className="w-full bg-gray-200 rounded-full h-2">
                                <div 
                                  className="bg-blue-600 h-2 rounded-full transition-all"
                                  style={{ width: `${uploadProgress.backdrop}%` }}
                                />
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="text-center">
                            <ImageIcon className="mx-auto h-12 w-12 text-gray-400" />
                            <div className="mt-2">
                              <label htmlFor="backdrop-upload" className="cursor-pointer">
                                <span className="mt-2 block text-sm font-medium text-gray-900">
                                  Click to upload backdrop
                                </span>
                                <input 
                                  id="backdrop-upload" 
                                  name="backdrop-upload" 
                                  type="file" 
                                  className="sr-only"
                                  accept="image/*"
                                  onChange={(e) => handleFileSelect(e.target.files?.[0] || null, 'backdrop')}
                                />
                              </label>
                              <p className="mt-1 text-xs text-gray-500">PNG, JPG, GIF up to 10MB</p>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                    
                    {/* Video Upload */}
                    <div className="space-y-2">
                      <Label htmlFor="video">Movie Video</Label>
                      <div className="border-2 border-dashed border-gray-300 rounded-lg p-4">
                        {files.video ? (
                          <div className="space-y-2">
                            <div className="flex items-center space-x-2">
                              <FileVideo className="h-8 w-8 text-blue-500" />
                              <div className="flex-1">
                                <p className="text-sm font-medium">{files.video.name}</p>
                                <p className="text-xs text-gray-500">{formatFileSize(files.video.size)}</p>
                              </div>
                              <Button
                                type="button"
                                variant="destructive"
                                size="sm"
                                onClick={() => handleFileSelect(null, 'video')}
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            </div>
                            {uploadProgress.video > 0 && uploadProgress.video < 100 && (
                              <div className="w-full bg-gray-200 rounded-full h-2">
                                <div 
                                  className="bg-blue-600 h-2 rounded-full transition-all"
                                  style={{ width: `${uploadProgress.video}%` }}
                                />
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="text-center">
                            <FileVideo className="mx-auto h-12 w-12 text-gray-400" />
                            <div className="mt-2">
                              <label htmlFor="video-upload" className="cursor-pointer">
                                <span className="mt-2 block text-sm font-medium text-gray-900">
                                  Click to upload video
                                </span>
                                <input 
                                  id="video-upload" 
                                  name="video-upload" 
                                  type="file" 
                                  className="sr-only"
                                  accept="video/*"
                                  onChange={(e) => handleFileSelect(e.target.files?.[0] || null, 'video')}
                                />
                              </label>
                              <p className="mt-1 text-xs text-gray-500">MP4, WebM, AVI up to 2GB</p>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                    
                    {/* Trailer Upload */}
                    <div className="space-y-2">
                      <Label htmlFor="trailer">Trailer Video (Optional)</Label>
                      <div className="border-2 border-dashed border-gray-300 rounded-lg p-4">
                        {files.trailer ? (
                          <div className="space-y-2">
                            <div className="flex items-center space-x-2">
                              <FileVideo className="h-8 w-8 text-green-500" />
                              <div className="flex-1">
                                <p className="text-sm font-medium">{files.trailer.name}</p>
                                <p className="text-xs text-gray-500">{formatFileSize(files.trailer.size)}</p>
                              </div>
                              <Button
                                type="button"
                                variant="destructive"
                                size="sm"
                                onClick={() => handleFileSelect(null, 'trailer')}
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            </div>
                            {uploadProgress.trailer > 0 && uploadProgress.trailer < 100 && (
                              <div className="w-full bg-gray-200 rounded-full h-2">
                                <div 
                                  className="bg-blue-600 h-2 rounded-full transition-all"
                                  style={{ width: `${uploadProgress.trailer}%` }}
                                />
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="text-center">
                            <FileVideo className="mx-auto h-12 w-12 text-gray-400" />
                            <div className="mt-2">
                              <label htmlFor="trailer-upload" className="cursor-pointer">
                                <span className="mt-2 block text-sm font-medium text-gray-900">
                                  Click to upload trailer
                                </span>
                                <input 
                                  id="trailer-upload" 
                                  name="trailer-upload" 
                                  type="file" 
                                  className="sr-only"
                                  accept="video/*"
                                  onChange={(e) => handleFileSelect(e.target.files?.[0] || null, 'trailer')}
                                />
                              </label>
                              <p className="mt-1 text-xs text-gray-500">MP4, WebM, AVI up to 500MB</p>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                    </div>
                  </div>
                  
                  <div className="space-y-2">
                    <Label htmlFor="description">Description</Label>
                    <Textarea 
                      id="description" 
                      placeholder="Movie description" 
                      rows={4} 
                      value={formData.description}
                      onChange={(e) => handleInputChange('description', e.target.value)}
                    />
                  </div>
                  
                  <Button 
                    type="submit" 
                    className="w-full" 
                    disabled={isUploading || (!formData.videoUrl && !files.video) || (!formData.posterUrl && !files.poster)}
                  >
                    {isUploading ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                        Uploading...
                      </>
                    ) : (
                      <>
                        <Plus className="h-4 w-4 mr-2" />
                        Add Movie
                      </>
                    )}
                  </Button>
                  
                  <p className="text-xs text-center text-muted-foreground mt-2">
                    Either video URL or local video file is required • Poster URL or file is required
                  </p>
                </form>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="settings" className="space-y-4">
            <AdminSocialMediaSettings onSettingsSaved={() => {
              queryClient.invalidateQueries();
            }} />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default AdminDashboard;
