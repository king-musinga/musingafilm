import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { 
  User, 
  Calendar, 
  Film, 
  Heart, 
  Star, 
  Clock, 
  Edit2, 
  Save, 
  X,
  PlayCircle,
  TrendingUp,
  Award
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import apiService from "@/services/api";
import { Movie } from "@/services/api";
import { useAuth } from "@/contexts/AuthContext";

interface UserProfile {
  id: number;
  username: string;
  full_name: string;
  avatar_url: string;
  bio: string;
  favorite_genres: string[];
  created_at: string;
}

interface UserStats {
  watched?: { count: number; avg_rating: string };
  added_to_watchlist?: { count: number };
  liked?: { count: number };
  rated?: { count: number };
}

interface RecentActivity {
  type: string;
  rating?: number;
  created_at: string;
  movie: {
    title: string;
    poster_url: string;
  };
}

const Profile = () => {
  const { username } = useParams<{ username: string }>();
  const { user: authUser, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [isEditing, setIsEditing] = useState(false);
  const [editForm, setEditForm] = useState({
    full_name: "",
    bio: "",
    favorite_genres: [] as string[],
    avatar_url: ""
  });
  const queryClient = useQueryClient();

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }

    // If accessing own profile, redirect to profile with username
    if (authUser && !username) {
      navigate(`/profile/${authUser.username}`, { replace: true });
      return;
    }
  }, [isAuthenticated, authUser, username, navigate]);

  const profileUsername = username || authUser?.username;

  const { data: profileData, isLoading } = useQuery({
    queryKey: ["profile", profileUsername],
    queryFn: () => apiService.getUserProfile(profileUsername || ""),
    enabled: !!profileUsername,
  });

  const updateProfileMutation = useMutation({
    mutationFn: (profileData: typeof editForm) => apiService.updateProfile(profileData),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["profile", profileUsername] });
      setIsEditing(false);
    },
  });

  useEffect(() => {
    if (profileData?.user) {
      setEditForm({
        full_name: profileData.user.full_name || "",
        bio: profileData.user.bio || "",
        favorite_genres: profileData.user.favorite_genres || [],
        avatar_url: profileData.user.avatar_url || ""
      });
    }
  }, [profileData]);

  const handleSaveProfile = () => {
    updateProfileMutation.mutate({
      ...editForm,
      username: profileUsername
    });
  };

  const handleGenreToggle = (genre: string) => {
    setEditForm(prev => ({
      ...prev,
      favorite_genres: prev.favorite_genres.includes(genre)
        ? prev.favorite_genres.filter(g => g !== genre)
        : [...prev.favorite_genres, genre]
    }));
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const getActivityIcon = (type: string) => {
    switch (type) {
      case 'watched':
        return <PlayCircle className="w-4 h-4 text-green-500" />;
      case 'liked':
        return <Heart className="w-4 h-4 text-red-500" />;
      case 'added_to_watchlist':
        return <Clock className="w-4 h-4 text-blue-500" />;
      case 'rated':
        return <Star className="w-4 h-4 text-yellow-500" />;
      default:
        return <Film className="w-4 h-4 text-gray-500" />;
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-cinema-dark flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-cinema-blue"></div>
      </div>
    );
  }

  if (!profileData) {
    return (
      <div className="min-h-screen bg-cinema-dark flex items-center justify-center">
        <div className="text-center">
          <User className="w-16 h-16 text-gray-600 mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-white mb-2">User not found</h2>
          <p className="text-gray-400">The profile you're looking for doesn't exist.</p>
        </div>
      </div>
    );
  }

  const { user, stats, recent_activity }: {
    user: UserProfile;
    stats: UserStats;
    recent_activity: RecentActivity[];
  } = profileData;

  const allGenres = ["Action", "Comedy", "Drama", "Horror", "Romance", "Sci-Fi", "Thriller", "Documentary"];

  return (
    <div className="min-h-screen bg-cinema-dark">
      {/* Profile Header */}
      <div className="bg-gradient-to-b from-cinema-blue/10 to-transparent">
        <div className="container mx-auto px-4 py-8">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col md:flex-row items-center md:items-start space-y-6 md:space-y-0 md:space-x-8"
          >
            {/* Avatar */}
            <div className="relative">
              <div className="w-32 h-32 md:w-40 md:h-40 rounded-full bg-gradient-to-br from-cinema-blue to-cinema-purple p-1">
                <div className="w-full h-full rounded-full bg-cinema-dark flex items-center justify-center overflow-hidden">
                  {user.avatar_url ? (
                    <img
                      src={user.avatar_url}
                      alt={user.username}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User className="w-16 h-16 md:w-20 md:h-20 text-gray-400" />
                  )}
                </div>
              </div>
              <div className="absolute bottom-0 right-0 bg-cinema-green w-6 h-6 rounded-full border-4 border-cinema-dark"></div>
            </div>

            {/* User Info */}
            <div className="flex-1 text-center md:text-left">
              <div className="flex items-center justify-center md:justify-start space-x-3 mb-2">
                <h1 className="text-3xl md:text-4xl font-bold text-white">
                  {user.full_name || user.username}
                </h1>
                {user.full_name && (
                  <span className="text-gray-400">@{user.username}</span>
                )}
              </div>
              
              {user.bio && (
                <p className="text-gray-300 mb-4 max-w-2xl">{user.bio}</p>
              )}

              <div className="flex flex-wrap justify-center md:justify-start gap-2 mb-4">
                {user.favorite_genres.map((genre) => (
                  <span
                    key={genre}
                    className="px-3 py-1 bg-cinema-blue/20 text-cinema-blue rounded-full text-sm"
                  >
                    {genre}
                  </span>
                ))}
              </div>

              <div className="flex items-center justify-center md:justify-start space-x-4 text-sm text-gray-400">
                <div className="flex items-center space-x-1">
                  <Calendar className="w-4 h-4" />
                  <span>Joined {formatDate(user.created_at)}</span>
                </div>
                <span>•</span>
                <div className="flex items-center space-x-1">
                  <Award className="w-4 h-4" />
                  <span>Cinema Enthusiast</span>
                </div>
              </div>

              {/* Edit Button - Only show for own profile */}
              <div className="mt-4">
                {authUser && authUser.username === user.username && !isEditing ? (
                  <Button
                    onClick={() => setIsEditing(true)}
                    className="bg-cinema-blue hover:bg-cinema-blue/80"
                  >
                    <Edit2 className="w-4 h-4 mr-2" />
                    Edit Profile
                  </Button>
                ) : authUser && authUser.username === user.username && isEditing ? (
                  <div className="flex space-x-2">
                    <Button
                      onClick={handleSaveProfile}
                      disabled={updateProfileMutation.isPending}
                      className="bg-green-600 hover:bg-green-700"
                    >
                      <Save className="w-4 h-4 mr-2" />
                      Save
                    </Button>
                    <Button
                      onClick={() => setIsEditing(false)}
                      variant="outline"
                    >
                      <X className="w-4 h-4 mr-2" />
                      Cancel
                    </Button>
                  </div>
                ) : null}
              </div>
            </div>
          </motion.div>
        </div>
      </div>

      {/* Edit Form */}
      {isEditing && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          className="border-t border-cinema-blue/20 bg-cinema-darker/50"
        >
          <div className="container mx-auto px-4 py-6">
            <div className="max-w-2xl mx-auto space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">Full Name</label>
                <Input
                  value={editForm.full_name}
                  onChange={(e) => setEditForm(prev => ({ ...prev, full_name: e.target.value }))}
                  placeholder="Enter your full name"
                  className="bg-cinema-dark border-cinema-blue/30"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">Bio</label>
                <Textarea
                  value={editForm.bio}
                  onChange={(e) => setEditForm(prev => ({ ...prev, bio: e.target.value }))}
                  placeholder="Tell us about yourself..."
                  className="bg-cinema-dark border-cinema-blue/30 min-h-[100px]"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">Favorite Genres</label>
                <div className="flex flex-wrap gap-2">
                  {allGenres.map((genre) => (
                    <button
                      key={genre}
                      onClick={() => handleGenreToggle(genre)}
                      className={`px-3 py-1 rounded-full text-sm transition-colors ${
                        editForm.favorite_genres.includes(genre)
                          ? "bg-cinema-blue text-white"
                          : "bg-cinema-dark border border-cinema-blue/30 text-gray-400 hover:border-cinema-blue"
                      }`}
                    >
                      {genre}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">Avatar URL</label>
                <Input
                  value={editForm.avatar_url}
                  onChange={(e) => setEditForm(prev => ({ ...prev, avatar_url: e.target.value }))}
                  placeholder="https://example.com/avatar.jpg"
                  className="bg-cinema-dark border-cinema-blue/30"
                />
              </div>
            </div>
          </div>
        </motion.div>
      )}

      {/* Stats Section */}
      <div className="container mx-auto px-4 py-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
        >
          <h2 className="text-2xl font-bold text-white mb-6">Statistics</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-cinema-darker/50 border border-cinema-blue/20 rounded-lg p-4 text-center">
              <PlayCircle className="w-8 h-8 text-green-500 mx-auto mb-2" />
              <div className="text-2xl font-bold text-white">{stats.watched?.count || 0}</div>
              <div className="text-sm text-gray-400">Movies Watched</div>
            </div>
            <div className="bg-cinema-darker/50 border border-cinema-blue/20 rounded-lg p-4 text-center">
              <Clock className="w-8 h-8 text-blue-500 mx-auto mb-2" />
              <div className="text-2xl font-bold text-white">{stats.added_to_watchlist?.count || 0}</div>
              <div className="text-sm text-gray-400">Watchlist</div>
            </div>
            <div className="bg-cinema-darker/50 border border-cinema-blue/20 rounded-lg p-4 text-center">
              <Heart className="w-8 h-8 text-red-500 mx-auto mb-2" />
              <div className="text-2xl font-bold text-white">{stats.liked?.count || 0}</div>
              <div className="text-sm text-gray-400">Liked</div>
            </div>
            <div className="bg-cinema-darker/50 border border-cinema-blue/20 rounded-lg p-4 text-center">
              <Star className="w-8 h-8 text-yellow-500 mx-auto mb-2" />
              <div className="text-2xl font-bold text-white">{stats.rated?.count || 0}</div>
              <div className="text-sm text-gray-400">Rated</div>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Recent Activity */}
      <div className="container mx-auto px-4 py-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          <h2 className="text-2xl font-bold text-white mb-6">Recent Activity</h2>
          {recent_activity.length > 0 ? (
            <div className="space-y-3">
              {recent_activity.map((activity, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.4 + index * 0.1 }}
                  className="flex items-center space-x-4 bg-cinema-darker/30 border border-cinema-blue/10 rounded-lg p-4"
                >
                  <div className="flex-shrink-0">
                    {getActivityIcon(activity.type)}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center space-x-2">
                      <span className="text-white font-medium">
                        {activity.type === 'watched' && 'Watched'}
                        {activity.type === 'liked' && 'Liked'}
                        {activity.type === 'added_to_watchlist' && 'Added to watchlist'}
                        {activity.type === 'rated' && 'Rated'}
                      </span>
                      <span className="text-cinema-blue">•</span>
                      <span className="text-white">{activity.movie.title}</span>
                      {activity.rating && (
                        <>
                          <span className="text-cinema-blue">•</span>
                          <div className="flex items-center space-x-1">
                            <Star className="w-3 h-3 text-yellow-400" />
                            <span className="text-yellow-400">{activity.rating}</span>
                          </div>
                        </>
                      )}
                    </div>
                    <div className="text-sm text-gray-400">
                      {formatDate(activity.created_at)}
                    </div>
                  </div>
                  {activity.movie.poster_url && (
                    <div className="flex-shrink-0 w-12 h-16 rounded overflow-hidden">
                      <img
                        src={activity.movie.poster_url}
                        alt={activity.movie.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                </motion.div>
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <Film className="w-12 h-12 text-gray-600 mx-auto mb-4" />
              <h3 className="text-white font-medium mb-2">No activity yet</h3>
              <p className="text-gray-400">Start watching movies to see your activity here!</p>
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
};

export default Profile;
