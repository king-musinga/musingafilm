import { useState, useEffect } from "react";
import { Plus, Edit, Trash2, Search, Filter, Play, X, Upload, Image as ImageIcon, Video as VideoIcon, Link as LinkIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogTrigger } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api, Movie } from "@/lib/api";
import { toast } from "sonner";

export default function Movies() {
  const [movies, setMovies] = useState<Movie[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalMovies, setTotalMovies] = useState(0);
  const [pageSize] = useState(10);
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);

  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editingMovieId, setEditingMovieId] = useState<number | null>(null);
  const [editOriginalMedia, setEditOriginalMedia] = useState<{
    videoType: 'local' | 'embed';
    videoUrl: string;
  } | null>(null);
  const [editMovie, setEditMovie] = useState<{
    title: string;
    category: string;
    year: number;
    rating: number;
    posterUrl: string;
    videoUrl: string;
    videoType: 'local' | 'embed';
    season: number | null;
    description: string;
    language: string;
    country: string;
    duration: number;
  } | null>(null);

  const [newMovie, setNewMovie] = useState<{
    title: string;
    category: string;
    year: number;
    rating: number;
    posterUrl: string;
    videoUrl: string;
    videoType: 'local' | 'embed';
    thumbnailFile: File | null;
    videoFile: File | null;
    season: number | null;
    description: string;
    language: string;
    country: string;
    duration: number;
  }>({
    title: '',
    category: '',
    year: new Date().getFullYear(),
    rating: 0,
    posterUrl: '',
    videoUrl: '',
    videoType: 'embed',
    thumbnailFile: null,
    videoFile: null,
    season: null,
    description: '',
    language: 'en',
    country: '',
    duration: 0
  });
  const [thumbnailPreview, setThumbnailPreview] = useState<string>('');
  const [videoFileName, setVideoFileName] = useState<string>('');
  const [isVideoDialogOpen, setIsVideoDialogOpen] = useState(false);
  const [currentVideoUrl, setCurrentVideoUrl] = useState<string>('');
  const [currentMovieTitle, setCurrentMovieTitle] = useState<string>('');
  const [currentVideoType, setCurrentVideoType] = useState<'local' | 'embed'>('local');
  const [currentPlayerMode, setCurrentPlayerMode] = useState<'video' | 'iframe'>('video');
  const [videoLoading, setVideoLoading] = useState(false);

  useEffect(() => {
    fetchMovies();
  }, [currentPage, searchTerm]);

  const fetchMovies = async () => {
    setIsLoading(true);
    try {
      const response = await api.getMovies({
        page: currentPage,
        limit: pageSize,
        search: searchTerm,
      });
      setMovies(response.items);
      setTotalMovies(response.total);
    } catch (error: any) {
      toast.error("Failed to fetch movies");
      console.error("Movies fetch error:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const openEditDialog = (movie: Movie) => {
    const resolvedVideoType: 'local' | 'embed' =
      (movie.videoType as 'local' | 'embed' | undefined) ||
      ((movie.videoUrl && movie.videoUrl.trim() !== '') ? 'embed' : 'local');
    // #region agent log
    fetch("http://127.0.0.1:7242/ingest/63122164-3941-41a5-bf82-57b80fc8db74", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ runId: "post-fix", hypothesisId: "H4", location: "src/pages/admin/Movies.tsx:102", message: "Open edit dialog with resolved video type", data: { movieId: movie.id, rawVideoType: (movie as any).videoType ?? null, hasVideoUrl: !!movie.videoUrl, resolvedVideoType, videoUrlPreview: (movie.videoUrl || "").slice(0, 80), hasPosterUrl: !!movie.posterUrl }, timestamp: Date.now() }) }).catch(() => {});
    // #endregion
    setEditingMovieId(movie.id);
    setEditOriginalMedia({
      videoType: resolvedVideoType,
      videoUrl: movie.videoUrl || '',
    });
    setEditMovie({
      title: movie.title || '',
      category: movie.category || '',
      year: Number(movie.year || new Date().getFullYear()),
      rating: Number(movie.rating || 0),
      posterUrl: movie.posterUrl || '',
      videoUrl: movie.videoUrl || '',
      videoType: resolvedVideoType,
      season: (movie as any).season ?? null,
      description: (movie as any).description || '',
      language: (movie as any).language || 'en',
      country: (movie as any).country || '',
      duration: Number((movie as any).duration || 0),
    });
    setIsEditDialogOpen(true);
  };

  const handleUpdateMovie = async () => {
    if (!editingMovieId || !editMovie) return;
    // #region agent log
    fetch("http://127.0.0.1:7242/ingest/63122164-3941-41a5-bf82-57b80fc8db74", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ runId: "pre-fix", hypothesisId: "H2", location: "src/pages/admin/Movies.tsx:123", message: "Handle update movie validation entry", data: { editingMovieId, videoType: editMovie.videoType, videoUrlLength: (editMovie.videoUrl || "").trim().length, posterUrlLength: (editMovie.posterUrl || "").trim().length }, timestamp: Date.now() }) }).catch(() => {});
    // #endregion

    if (!editMovie.title || !editMovie.category || !editMovie.year) {
      toast.error('Please fill in all required fields');
      return;
    }

    // Only require a video URL when the movie is using an embed/link video.
    // For local uploads, videoUrl can be a server path (or unchanged) and shouldn't block updating posterUrl.
    if (editMovie.videoType === 'embed') {
      const currentVideoUrl = (editMovie.videoUrl || "").trim();
      const originalVideoUrl = (editOriginalMedia?.videoUrl || "").trim();
      const switchedToEmbed = editOriginalMedia ? editOriginalMedia.videoType !== 'embed' : false;
      const clearedExistingEmbedUrl =
        (editOriginalMedia?.videoType === 'embed') &&
        originalVideoUrl !== '' &&
        currentVideoUrl === '';

      if (currentVideoUrl === '' && (switchedToEmbed || clearedExistingEmbedUrl)) {
        // #region agent log
        fetch("http://127.0.0.1:7242/ingest/63122164-3941-41a5-bf82-57b80fc8db74", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ runId: "post-fix", hypothesisId: "H5", location: "src/pages/admin/Movies.tsx:132", message: "Blocked update because embed URL required after media change", data: { editingMovieId, videoType: editMovie.videoType, switchedToEmbed, clearedExistingEmbedUrl, originalVideoUrlLength: originalVideoUrl.length, currentVideoUrlLength: currentVideoUrl.length, posterUrlProvided: !!(editMovie.posterUrl || "").trim() }, timestamp: Date.now() }) }).catch(() => {});
        // #endregion
        toast.error('Please paste a video link');
        return;
      }
    }

    const rating = editMovie.rating || 0;
    if (isNaN(rating) || rating < 0 || rating > 10) {
      toast.error('Rating must be between 0 and 10');
      return;
    }

    const year = editMovie.year;
    if (isNaN(year) || year < 1900 || year > new Date().getFullYear() + 10) {
      toast.error('Please enter a valid year');
      return;
    }

    try {
      const payload: {
        title: string;
        category: string;
        year: number;
        rating: number;
        posterUrl: string;
        season: number | null;
        description: string;
        language: string;
        country: string;
        duration: number;
        videoType?: "local" | "embed";
        videoUrl?: string;
      } = {
        title: editMovie.title,
        category: editMovie.category,
        year: Number(editMovie.year),
        rating: Number(editMovie.rating || 0),
        posterUrl: editMovie.posterUrl,
        season: editMovie.season,
        description: editMovie.description,
        language: editMovie.language,
        country: editMovie.country,
        duration: editMovie.duration,
      };

      const currentVideoUrl = (editMovie.videoUrl || "").trim();
      const originalVideoUrl = (editOriginalMedia?.videoUrl || "").trim();
      const videoTypeChanged = !!editOriginalMedia && editMovie.videoType !== editOriginalMedia.videoType;
      const videoUrlChanged = currentVideoUrl !== originalVideoUrl;

      if (videoTypeChanged || videoUrlChanged) {
        payload.videoType = editMovie.videoType;
        payload.videoUrl = editMovie.videoUrl;
      }

      // #region agent log
      fetch("http://127.0.0.1:7242/ingest/63122164-3941-41a5-bf82-57b80fc8db74", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ runId: "post-fix", hypothesisId: "H6", location: "src/pages/admin/Movies.tsx:handleUpdateMovie", message: "Update payload prepared", data: { editingMovieId, includeVideoFields: videoTypeChanged || videoUrlChanged, videoTypeChanged, videoUrlChanged, videoType: editMovie.videoType, currentVideoUrlLength: currentVideoUrl.length, originalVideoUrlLength: originalVideoUrl.length, posterUrlLength: (editMovie.posterUrl || "").trim().length }, timestamp: Date.now() }) }).catch(() => {});
      // #endregion

      const updated = await api.updateMovie(editingMovieId, payload);

      // #region agent log
      fetch("http://127.0.0.1:7242/ingest/63122164-3941-41a5-bf82-57b80fc8db74", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ runId: "post-fix", hypothesisId: "H9", location: "src/pages/admin/Movies.tsx:handleUpdateMovie", message: "Movie update succeeded", data: { editingMovieId, updatedId: updated?.id ?? null }, timestamp: Date.now() }) }).catch(() => {});
      // #endregion

      toast.success('Movie updated successfully');
      setMovies((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      setIsEditDialogOpen(false);
    } catch (e: any) {
      toast.error(e?.message || 'Failed to update movie');
    }
  };

  const handleConvertToLink = async (movie: Movie) => {
    const url = window.prompt(
      'Paste the external video link (YouTube/Vimeo/Archive OR direct .mp4/.webm/.m3u8):',
      ''
    );
    if (!url || url.trim() === '') return;

    const deleteLocal = window.confirm(
      'Do you want to delete the local uploaded video file from the server to save disk space?\n\n(Only deletes if the old video is stored under /uploads/.)'
    );

    try {
      const updated = await api.updateMovie(movie.id, {
        videoType: 'embed',
        videoUrl: url.trim(),
        deleteLocal,
      });
      toast.success('Movie converted to link successfully');
      setMovies((prev) => prev.map((m) => (m.id === movie.id ? updated : m)));
    } catch (e: any) {
      toast.error(e?.message || 'Failed to convert movie to link');
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setCurrentPage(1);
    fetchMovies();
  };

  const handlePlay = (movie: Movie) => {
    // Open video player dialog
    let videoUrl = null;
    
    if (movie.videoUrl && movie.videoUrl.trim() !== '') {
      if (movie.videoType === 'embed') {
        // For embed videos, use the URL as-is (already converted to embed format)
        videoUrl = movie.videoUrl;
      } else {
        // For local videos, construct full URL
        videoUrl = movie.videoUrl.startsWith('http') 
          ? movie.videoUrl 
          : `http://localhost:4000${movie.videoUrl}`;
      }
    }
    
    // For testing: use a sample video if local video fails
    if (!videoUrl) {
      videoUrl = 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4';
      toast.info('Using sample video for testing');
    }
    
    const isDirectVideoUrl = (url: string) => /\.(mp4|webm|ogg|m3u8)(\?|#|$)/i.test(url);

    if (videoUrl) {
      setCurrentVideoUrl(videoUrl);
      setCurrentMovieTitle(movie.title);
      setCurrentVideoType(movie.videoType || 'local');
      // If embed is a direct video file, use <video>. Otherwise use <iframe>.
      if ((movie.videoType || 'local') === 'embed' && !isDirectVideoUrl(videoUrl)) {
        setCurrentPlayerMode('iframe');
      } else {
        setCurrentPlayerMode('video');
      }
      setVideoLoading(true);
      setIsVideoDialogOpen(true);
    } else {
      toast.error('No video URL available for this movie');
    }
  };

  const handleDelete = async (movieId: number) => {
    if (!confirm("Are you sure you want to delete this movie?")) return;
    
    try {
      await api.deleteMovie(movieId);
      toast.success("Movie deleted successfully");
      fetchMovies();
    } catch (error: any) {
      toast.error("Failed to delete movie");
    }
  };

  const handleAddMovie = async () => {
    try {
      // Validate required fields
      if (!newMovie.title || !newMovie.category || !newMovie.year) {
        toast.error("Please fill in all required fields");
        return;
      }

      // Validate video depending on mode
      if (newMovie.videoType === 'embed') {
        if (!newMovie.videoUrl || newMovie.videoUrl.trim() === '') {
          toast.error('Please paste a video link');
          return;
        }
      } else {
        if (!newMovie.videoFile) {
          toast.error('Please choose a video file to upload');
          return;
        }
      }

      if (newMovie.category === 'Season' && !newMovie.season) {
        toast.error("Please enter a season number for  Series");
        return;
      }

      // Validate rating
      const rating = newMovie.rating || 0;
      if (isNaN(rating) || rating < 0 || rating > 10) {
        toast.error("Rating must be between 0 and 10");
        return;
      }

      // Validate year
      const year = newMovie.year;
      if (isNaN(year) || year < 1900 || year > new Date().getFullYear() + 10) {
        toast.error("Please enter a valid year");
        return;
      }

      const formData = new FormData();
      formData.append('title', newMovie.title);
      formData.append('category', newMovie.category);
      formData.append('year', year.toString());
      formData.append('rating', rating.toString());
      formData.append('posterUrl', newMovie.posterUrl);
      formData.append('videoUrl', newMovie.videoUrl);
      formData.append('videoType', newMovie.videoType);
      formData.append('description', newMovie.description);
      formData.append('language', newMovie.language);
      formData.append('country', newMovie.country);
      formData.append('duration', newMovie.duration.toString());
      
      if (newMovie.season !== null) {
        formData.append('season', newMovie.season.toString());
      }
      
      if (newMovie.thumbnailFile) {
        formData.append('thumbnail', newMovie.thumbnailFile);
      }

      if (newMovie.videoType === 'local' && newMovie.videoFile) {
        formData.append('video', newMovie.videoFile);
      }

      // Call actual API
      try {
        const result = await api.createMovie(formData);
        toast.success("Movie added successfully!");
        
        // Reset form
        setNewMovie({
          title: '',
          category: '',
          year: new Date().getFullYear(),
          rating: 0,
          posterUrl: '',
          videoUrl: '',
          videoType: 'embed',
          thumbnailFile: null,
          videoFile: null,
          season: null,
          description: '',
          language: 'en',
          country: '',
          duration: 0
        });
        setThumbnailPreview('');
        setVideoFileName('');
      } catch (apiError: any) {
        toast.error(apiError.message || "Failed to add movie");
      }
    } catch (error: any) {
      toast.error(error.message || "Failed to add movie");
    }
  };
  
  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      // Check if file is an image
      if (!file.type.startsWith('image/')) {
        toast.error('Please select an image file');
        return;
      }
      
      // Check file size (max 50MB for images - more generous)
      if (file.size > 50 * 1024 * 1024) {
        toast.error('File size must be less than 50MB');
        return;
      }
      
      setNewMovie(prev => ({ ...prev, thumbnailFile: file, posterUrl: '' }));
      
      // Create preview
      const reader = new FileReader();
      reader.onload = (e) => {
        setThumbnailPreview(e.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const clearThumbnail = () => {
    setNewMovie(prev => ({ ...prev, thumbnailFile: null }));
    setThumbnailPreview('');
  };

  const handleVideoChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      // Check if file is a video
      if (!file.type.startsWith('video/')) {
        toast.error('Please select a video file');
        return;
      }
      
      // Check file size (max 2GB for videos - more generous)
      if (file.size > 2 * 1024 * 1024 * 1024) {
        toast.error('File size must be less than 2GB');
        return;
      }
      
      setNewMovie(prev => ({ ...prev, videoFile: file, videoUrl: '' }));
      setVideoFileName(file.name);
    }
  };

  const clearVideo = () => {
    setNewMovie(prev => ({ ...prev, videoFile: null }));
    setVideoFileName('');
  };

  const totalPages = Math.ceil(totalMovies / pageSize);

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">Movies</h1>
          <p className="text-muted-foreground mt-1">Manage your movie collection ({totalMovies} total)</p>
        </div>
        <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
          <DialogTrigger asChild>
            <Button>
              Add Movie
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[500px] max-h-[85vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="text-lg font-semibold">Add New Movie</DialogTitle>
              <DialogDescription className="text-sm text-gray-600">
                Add a new movie to your collection with thumbnail and video files.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-2">
              <div className="grid grid-cols-1 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="title" className="text-sm font-medium text-gray-700">Title *</Label>
                  <Input
                    id="title"
                    value={newMovie.title}
                    onChange={(e) => setNewMovie(prev => ({ ...prev, title: e.target.value }))}
                    placeholder="Enter movie title"
                    className="bg-white border-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 text-gray-900 placeholder-gray-500 h-10"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="category" className="text-sm font-medium text-gray-700">Category *</Label>
                  <Select value={newMovie.category} onValueChange={(value) => setNewMovie(prev => ({ ...prev, category: value }))}>
                    <SelectTrigger className="bg-white border-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 text-gray-900 h-10">
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Action">Action</SelectItem>
                      <SelectItem value="Comedy">Comedy</SelectItem>
                      <SelectItem value="Drama">Drama</SelectItem>
                      <SelectItem value="Horror">Horror</SelectItem>
                      <SelectItem value="Indian">Indian</SelectItem>
                      <SelectItem value="Romance">Romance</SelectItem>
                      <SelectItem value="Sci-Fi">Sci-Fi</SelectItem>
                      <SelectItem value="Thriller">Thriller</SelectItem>
                      <SelectItem value="Season"> Season</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="year" className="text-sm font-medium text-gray-700">Year *</Label>
                  <Input
                    id="year"
                    type="number"
                    min="1900"
                    max={new Date().getFullYear() + 10}
                    value={newMovie.year || ''}
                    onChange={(e) => {
                      const value = e.target.value;
                      const numValue = value === '' ? new Date().getFullYear() : parseInt(value);
                      setNewMovie(prev => ({ ...prev, year: isNaN(numValue) ? new Date().getFullYear() : numValue }));
                    }}
                    placeholder="2024"
                    className="bg-white border-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 text-gray-900 placeholder-gray-500 h-10"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="rating" className="text-sm font-medium text-gray-700">Rating</Label>
                  <Input
                    id="rating"
                    type="number"
                    min="0"
                    max="10"
                    step="0.1"
                    value={newMovie.rating || ''}
                    onChange={(e) => {
                      const value = e.target.value;
                      const numValue = value === '' ? 0 : parseFloat(value);
                      setNewMovie(prev => ({ ...prev, rating: isNaN(numValue) ? 0 : numValue }));
                    }}
                    placeholder="8.5"
                    className="bg-white border-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 text-gray-900 placeholder-gray-500 h-10"
                  />
                </div>
              </div>
              
              {/* Season field - only show when TV Series is selected */}
              {newMovie.category === 'Season' && (
                <div className="space-y-1">
                  <Label htmlFor="season" className="text-sm font-medium text-gray-700">Season Number *</Label>
                  <Input
                    id="season"
                    type="number"
                    min="1"
                    max="50"
                    value={newMovie.season || ''}
                    onChange={(e) => {
                      const value = e.target.value;
                      const numValue = value === '' ? null : parseInt(value);
                      setNewMovie(prev => ({ ...prev, season: isNaN(numValue) ? null : numValue }));
                    }}
                    placeholder="1"
                    className="bg-white border-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 text-gray-900 placeholder-gray-500 h-10"
                    required
                  />
                </div>
              )}
              
              {/* Additional Fields */}
              <div className="grid grid-cols-1 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="description" className="text-sm font-medium text-gray-700">Description</Label>
                  <Textarea
                    id="description"
                    value={newMovie.description}
                    onChange={(e) => setNewMovie(prev => ({ ...prev, description: e.target.value }))}
                    placeholder="Enter movie description..."
                    className="bg-white border-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 text-gray-900 placeholder-gray-500 min-h-[80px] resize-none"
                    rows={3}
                  />
                </div>
              </div>
              
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="language" className="text-sm font-medium text-gray-700">Language</Label>
                  <Select value={newMovie.language} onValueChange={(value) => setNewMovie(prev => ({ ...prev, language: value }))}>
                    <SelectTrigger className="bg-white border-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 text-gray-900 h-10">
                      <SelectValue placeholder="Select language" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="en">English</SelectItem>
                      <SelectItem value="rw">Kinyarwanda</SelectItem>
                      <SelectItem value="fr">French</SelectItem>
                      <SelectItem value="sw">Swahili</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                <div className="space-y-1">
                  <Label htmlFor="country" className="text-sm font-medium text-gray-700">Country</Label>
                  <Input
                    id="country"
                    value={newMovie.country}
                    onChange={(e) => setNewMovie(prev => ({ ...prev, country: e.target.value }))}
                    placeholder="Rwanda"
                    className="bg-white border-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 text-gray-900 placeholder-gray-500 h-10"
                  />
                </div>
                
                <div className="space-y-1">
                  <Label htmlFor="duration" className="text-sm font-medium text-gray-700">Duration (min)</Label>
                  <Input
                    id="duration"
                    type="number"
                    min="1"
                    max="600"
                    value={newMovie.duration || ''}
                    onChange={(e) => {
                      const value = e.target.value;
                      const numValue = value === '' ? 0 : parseInt(value);
                      setNewMovie(prev => ({ ...prev, duration: isNaN(numValue) ? 0 : numValue }));
                    }}
                    placeholder="120"
                    className="bg-white border-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 text-gray-900 placeholder-gray-500 h-10"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-base font-semibold">Movie Thumbnail</Label>
                <div className="space-y-2">
                  {/* File Upload Section */}
                  <div className="relative group">
                    <div className="border-2 border-dashed border-gray-300 hover:border-blue-400 rounded-lg p-4 transition-all duration-300 bg-gradient-to-br from-gray-50/50 to-blue-50/30 hover:from-blue-50/50 hover:to-blue-100/40">
                      <input
                        id="thumbnail-upload"
                        type="file"
                        accept="image/*"
                        onChange={handleFileChange}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
                      />
                      <div className="text-center pointer-events-none">
                        {thumbnailPreview ? (
                          <div className="space-y-3">
                            <div className="relative inline-block group/img">
                              <div className="absolute -inset-1 bg-gradient-to-r from-blue-600 to-purple-600 rounded-lg blur opacity-25 group-hover/img:opacity-75 transition duration-300"></div>
                              <img 
                                src={thumbnailPreview} 
                                alt="Thumbnail preview" 
                                className="relative h-32 w-32 object-cover rounded-lg shadow-xl border-2 border-white"
                              />
                              <div className="absolute -top-2 -right-2 opacity-0 group-hover/img:opacity-100 transition-all duration-300">
                                <Button
                                  type="button"
                                  size="sm"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    clearThumbnail();
                                  }}
                                  className="bg-red-500 hover:bg-red-600 text-white rounded-full p-1 shadow-lg transform hover:scale-110 transition-all duration-200"
                                >
                                  <X className="h-3 w-3" />
                                </Button>
                              </div>
                            </div>
                            <div className="space-y-1">
                              <p className="text-sm font-medium text-gray-800">Image selected</p>
                              <Button type="button" className="pointer-events-auto bg-blue-600 hover:bg-blue-700 text-white px-4 py-1 text-sm">
                                Change
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-3">
                            <div className="relative">
                              <div className="absolute inset-0 bg-gradient-to-r from-blue-400 to-purple-400 rounded-full blur-lg opacity-20 group-hover:opacity-30 transition duration-300"></div>
                              <div className="relative bg-gradient-to-br from-blue-100 to-purple-100 rounded-full p-3 mx-auto w-16 h-16 flex items-center justify-center group-hover:scale-110 transition-transform duration-300">
                                <ImageIcon className="h-8 w-8 text-blue-600" />
                              </div>
                            </div>
                            <div className="space-y-1">
                              <p className="text-sm font-semibold text-gray-800">Drop image or click</p>
                              <div className="flex items-center justify-center space-x-2 text-xs text-gray-500">
                                <span className="flex items-center">
                                  <div className="w-1.5 h-1.5 bg-green-500 rounded-full mr-1"></div>
                                  50MB max
                                </span>
                              </div>
                            </div>
                            <Button type="button" className="pointer-events-auto bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white px-4 py-1 text-sm shadow transform hover:scale-105 transition-all duration-200">
                              <Upload className="h-3 w-3 mr-1" />
                              Choose
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  
                  {/* OR Divider */}
                  <div className="relative my-3">
                    <div className="absolute inset-0 flex items-center">
                      <div className="w-full border-t border-gray-300"></div>
                    </div>
                    <div className="relative flex justify-center">
                      <span className="px-3 bg-white text-gray-600 font-medium text-xs border border-gray-300 rounded-full shadow-sm">OR</span>
                    </div>
                  </div>
                  
                  {/* URL Input */}
                  <div className="space-y-1">
                    <Label htmlFor="posterUrl" className="text-sm font-medium text-gray-700 flex items-center">
                      <span className="w-1.5 h-1.5 bg-blue-500 rounded-full mr-1.5"></span>
                      Thumbnail URL
                    </Label>
                    <div className="relative group">
                      <Input
                        id="posterUrl"
                        value={newMovie.posterUrl}
                        onChange={(e) => setNewMovie(prev => ({ ...prev, posterUrl: e.target.value }))}
                        placeholder="https://example.com/poster.jpg"
                        className="bg-white border-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-200 transition-all duration-200 pr-10 h-9 text-gray-900 placeholder-gray-500"
                      />
                      {newMovie.posterUrl && (
                        <div className="absolute inset-y-0 right-0 flex items-center pr-2">
                          <div className="bg-green-100 text-green-600 p-1 rounded">
                            <ImageIcon className="h-3 w-3" />
                          </div>
                        </div>
                      )}
                      {!newMovie.posterUrl && (
                        <div className="absolute inset-y-0 right-0 flex items-center pr-2">
                          <div className="text-gray-400">
                            <ImageIcon className="h-3 w-3" />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-base font-semibold">Movie Video</Label>
                
                <div className="space-y-2">
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant={newMovie.videoType === 'embed' ? 'default' : 'outline'}
                      onClick={() => setNewMovie(prev => ({ ...prev, videoType: 'embed' }))}
                      className={newMovie.videoType === 'embed' ? "bg-purple-600 hover:bg-purple-700 text-white" : "border-gray-300 text-gray-700 hover:bg-gray-50"}
                    >
                      <LinkIcon className="h-4 w-4 mr-2" />
                      Via Link
                    </Button>
                    <Button
                      type="button"
                      variant={newMovie.videoType === 'local' ? 'default' : 'outline'}
                      onClick={() => setNewMovie(prev => ({ ...prev, videoType: 'local', videoUrl: '' }))}
                      className={newMovie.videoType === 'local' ? "bg-blue-600 hover:bg-blue-700 text-white" : "border-gray-300 text-gray-700 hover:bg-gray-50"}
                    >
                      <Upload className="h-4 w-4 mr-2" />
                      Upload Local
                    </Button>
                  </div>

                  <div className="space-y-2">
                    <div className="space-y-1">
                      <Label htmlFor="embedUrl" className="text-sm font-medium text-gray-700 flex items-center">
                        <span className="w-1.5 h-1.5 bg-purple-500 rounded-full mr-1.5"></span>
                        Video URL
                      </Label>
                      <div className="relative group">
                        <Input
                          id="embedUrl"
                          value={newMovie.videoUrl}
                          onChange={(e) => setNewMovie(prev => ({ ...prev, videoUrl: e.target.value, videoType: 'embed' }))}
                          placeholder="YouTube/Vimeo/Archive, direct .mp4/.m3u8, Google Drive, Dropbox, OneDrive"
                          className="bg-white border-gray-400 focus:border-purple-500 focus:ring-2 focus:ring-purple-200 transition-all duration-200 pr-10 h-9 text-gray-900 placeholder-gray-500"
                          disabled={newMovie.videoType === 'local'}
                        />
                        {newMovie.videoUrl && (
                          <div className="absolute inset-y-0 right-0 flex items-center pr-2">
                            <div className="bg-purple-100 text-purple-600 p-1 rounded">
                              <VideoIcon className="h-3 w-3" />
                            </div>
                          </div>
                        )}
                        {!newMovie.videoUrl && (
                          <div className="absolute inset-y-0 right-0 flex items-center pr-2">
                            <div className="text-gray-400">
                              <VideoIcon className="h-3 w-3" />
                            </div>
                          </div>
                        )}
                      </div>
                      <p className="text-xs text-gray-500 mt-1">
                        Supports YouTube, Vimeo, Internet Archive, direct video URLs, and common cloud links.
                      </p>
                    </div>
                  </div>

                  {newMovie.videoType === 'local' && (
                    <div className="space-y-2 pt-2">
                      <Label className="text-sm font-medium text-gray-700 flex items-center">
                        <span className="w-1.5 h-1.5 bg-blue-500 rounded-full mr-1.5"></span>
                        Upload Video File
                      </Label>
                      <div className="bg-gray-50 border border-gray-300 rounded-lg p-3">
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-gray-800 truncate">
                              {videoFileName || "No video selected"}
                            </div>
                            <div className="text-xs text-gray-500">Max 2GB • MP4/WebM/MKV etc.</div>
                          </div>
                          <div className="flex items-center gap-2">
                            <label className="inline-flex items-center justify-center rounded-md text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none h-9 px-3 bg-blue-600 text-white hover:bg-blue-700 cursor-pointer">
                              <input
                                type="file"
                                accept="video/*"
                                className="hidden"
                                onChange={handleVideoChange}
                              />
                              <VideoIcon className="h-4 w-4 mr-2" />
                              Choose
                            </label>
                            {newMovie.videoFile && (
                              <Button
                                type="button"
                                variant="outline"
                                onClick={clearVideo}
                                className="h-9 px-3 border-gray-300 text-gray-700 hover:bg-gray-100"
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-3 pt-6 border-t border-gray-200">
              <Button 
                type="button"
                variant="outline" 
                onClick={() => setIsAddDialogOpen(false)}
                className="px-6 py-2 border-gray-300 text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </Button>
              <Button 
                type="button"
                onClick={handleAddMovie}
                className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white"
              >
                <Plus className="h-4 w-4 mr-2" />
                Add Movie
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Search and Filter */}
      <Card className="border-border/50 bg-card/50 backdrop-blur">
        <CardContent className="p-4">
          <form onSubmit={handleSearch} className="flex gap-4">
            <div className="flex-1">
              <Input
                placeholder="Search movies by title..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="bg-secondary border-border"
              />
            </div>
            <Button type="submit" variant="outline">
              <Search className="h-4 w-4 mr-2" />
              Search
            </Button>
            <Button variant="outline">
              <Filter className="h-4 w-4 mr-2" />
              Filter
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Movies Table */}
      <Card className="border-border/50 bg-card/50 backdrop-blur">
        <CardHeader>
          <CardTitle>All Movies</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-4">
              {[...Array(pageSize)].map((_, i) => (
                <div key={i} className="h-16 bg-muted animate-pulse rounded-lg" />
              ))}
            </div>
          ) : movies.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-muted-foreground">No movies found</p>
            </div>
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow className="border-border hover:bg-transparent">
                    <TableHead>Poster</TableHead>
                    <TableHead>Title</TableHead>
                    <TableHead>Category</TableHead>
                    <TableHead>Year</TableHead>
                    <TableHead>Rating</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {movies.map((movie) => (
                    <TableRow key={movie.id} className="border-border hover:bg-muted/50 transition-colors">
                      <TableCell>
                        <div className="h-12 w-12 rounded-lg bg-muted flex items-center justify-center overflow-hidden">
                          {movie.posterUrl && movie.posterUrl.trim() !== '' ? (
                            <img 
                              src={movie.posterUrl.startsWith('http') 
                                ? movie.posterUrl 
                                : `http://localhost:4000${movie.posterUrl}`
                              } 
                              alt={movie.title}
                              className="h-full w-full object-cover"
                              onError={(e) => {
                                e.currentTarget.src = '';
                                e.currentTarget.className = 'h-full w-full bg-muted flex items-center justify-center text-2xl';
                                e.currentTarget.innerHTML = '🎬';
                              }}
                            />
                          ) : (
                            <span className="text-2xl">🎬</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="font-medium">{movie.title}</TableCell>
                      <TableCell>{movie.category || 'N/A'}</TableCell>
                      <TableCell>{movie.year || 'N/A'}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <span className="text-yellow-500">⭐</span>
                          {movie.rating || 'N/A'}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="hover:bg-primary/10 hover:text-primary"
                            onClick={() => openEditDialog(movie)}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          {movie.videoType !== 'embed' && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="hover:bg-blue-100 hover:text-blue-600"
                              onClick={() => handleConvertToLink(movie)}
                              title="Convert to external link (save space)"
                            >
                              <LinkIcon className="h-4 w-4" />
                            </Button>
                          )}
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="hover:bg-green-100 hover:text-green-600"
                            onClick={() => handlePlay(movie)}
                          >
                            <Play className="h-4 w-4" />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="hover:bg-destructive/10 hover:text-destructive"
                            onClick={() => handleDelete(movie.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex justify-between items-center mt-4">
                  <div className="text-sm text-muted-foreground">
                    Showing {((currentPage - 1) * pageSize) + 1} to {Math.min(currentPage * pageSize, totalMovies)} of {totalMovies} movies
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                      disabled={currentPage === 1}
                    >
                      Previous
                    </Button>
                    <span className="flex items-center px-3 text-sm">
                      Page {currentPage} of {totalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                      disabled={currentPage === totalPages}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
      
      {/* Video Player Dialog */}
      <Dialog open={isVideoDialogOpen} onOpenChange={setIsVideoDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh]">
          <DialogHeader>
            <DialogTitle>{currentMovieTitle}</DialogTitle>
            <DialogDescription>
              Video player for {currentMovieTitle}
            </DialogDescription>
          </DialogHeader>
          <div className="aspect-video bg-black rounded-lg overflow-hidden">
            {videoLoading && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/50 z-10">
                <div className="text-white">Loading video...</div>
              </div>
            )}
            {currentPlayerMode === 'iframe' ? (
              <iframe
                src={currentVideoUrl}
                className="w-full h-full"
                frameBorder="0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                onLoad={() => {
                  setVideoLoading(false);
                  console.log('Embed video loaded successfully');
                }}
                onError={() => {
                  setVideoLoading(false);
                  toast.error('Failed to load embed video');
                }}
              />
            ) : (
              <video
                src={currentVideoUrl}
                controls
                autoPlay
                className="w-full h-full"
                preload="metadata"
                onLoadStart={() => console.log('Video loading started')}
                onLoadedData={() => {
                  setVideoLoading(false);
                  console.log('Video loaded successfully');
                }}
                onCanPlay={() => {
                  setVideoLoading(false);
                  console.log('Video can play');
                }}
                onDurationChange={(e) => {
                  const video = e.target as HTMLVideoElement;
                  console.log('Video duration:', video.duration);
                }}
                onError={(e) => {
                  setVideoLoading(false);
                  const video = e.target as HTMLVideoElement;
                  console.error('Video error:', e);
                  console.error('Video error code:', video.error?.code);
                  console.error('Video error message:', video.error?.message);
                  console.error('Video networkState:', video.networkState);
                  console.error('Video readyState:', video.readyState);
                  
                  let errorMessage = 'Failed to load video';
                  if (video.error?.code === 1) {
                    errorMessage = 'Video loading aborted';
                  } else if (video.error?.code === 2) {
                    errorMessage = 'Network error - check server connection';
                  } else if (video.error?.code === 3) {
                    errorMessage = 'Video decoding error - unsupported format or codec';
                  } else if (video.error?.code === 4) {
                    errorMessage = 'Video format not supported by this browser';
                  }
                  
                  toast.error(`${errorMessage}. Try a different browser or convert the video to a different format.`);
                }}
              >
                Your browser does not support the video tag.
              </video>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Edit Movie Dialog */}
      <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Movie</DialogTitle>
            <DialogDescription>Update movie details and video link.</DialogDescription>
          </DialogHeader>

          {editMovie && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-title">Title</Label>
                  <Input
                    id="edit-title"
                    value={editMovie.title}
                    onChange={(e) => setEditMovie((p) => (p ? { ...p, title: e.target.value } : p))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-category">Category</Label>
                  <Input
                    id="edit-category"
                    value={editMovie.category}
                    onChange={(e) => setEditMovie((p) => (p ? { ...p, category: e.target.value } : p))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-year">Year</Label>
                  <Input
                    id="edit-year"
                    type="number"
                    value={editMovie.year}
                    onChange={(e) => setEditMovie((p) => (p ? { ...p, year: Number(e.target.value) } : p))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-rating">Rating (0-10)</Label>
                  <Input
                    id="edit-rating"
                    type="number"
                    step="0.1"
                    value={editMovie.rating}
                    onChange={(e) => setEditMovie((p) => (p ? { ...p, rating: Number(e.target.value) } : p))}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-poster">Poster URL</Label>
                <Input
                  id="edit-poster"
                  value={editMovie.posterUrl}
                  onChange={(e) => setEditMovie((p) => (p ? { ...p, posterUrl: e.target.value } : p))}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-video-url">Video URL</Label>
                <Input
                  id="edit-video-url"
                  value={editMovie.videoUrl}
                  onChange={(e) => setEditMovie((p) => (p ? { ...p, videoUrl: e.target.value } : p))}
                  placeholder="Direct .mp4/.m3u8 or YouTube/Vimeo/Archive link"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit-language">Language</Label>
                  <Input
                    id="edit-language"
                    value={editMovie.language}
                    onChange={(e) => setEditMovie((p) => (p ? { ...p, language: e.target.value } : p))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-country">Country</Label>
                  <Input
                    id="edit-country"
                    value={editMovie.country}
                    onChange={(e) => setEditMovie((p) => (p ? { ...p, country: e.target.value } : p))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-duration">Duration (minutes)</Label>
                  <Input
                    id="edit-duration"
                    type="number"
                    value={editMovie.duration}
                    onChange={(e) => setEditMovie((p) => (p ? { ...p, duration: Number(e.target.value) } : p))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit-season">Season (optional)</Label>
                  <Input
                    id="edit-season"
                    type="number"
                    value={editMovie.season ?? ''}
                    onChange={(e) => {
                      const v = e.target.value;
                      setEditMovie((p) => (p ? { ...p, season: v === '' ? null : Number(v) } : p));
                    }}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit-description">Description</Label>
                <Textarea
                  id="edit-description"
                  value={editMovie.description}
                  onChange={(e) => setEditMovie((p) => (p ? { ...p, description: e.target.value } : p))}
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setIsEditDialogOpen(false)}>
                  Cancel
                </Button>
                <Button onClick={handleUpdateMovie}>
                  Save Changes
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

