import { useState, useEffect } from "react";
import { TrendingUp, Eye, Download, Star } from "lucide-react";
import { StatsCard } from "@/components/admin/StatsCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { api } from "@/lib/api";
import { toast } from "sonner";

interface AnalyticsData {
  activity: Array<{ date: string; users: number }>;
  topMovies: Array<{ title: string; views: number }>;
  downloadTrends: Array<{
    month: string;
    action: number;
    drama: number;
    comedy: number;
  }>;
  demographics: Array<{ name: string; value: number }>;
  totalUsers?: number;
  totalViews?: number;
  avgRating?: number;
}

export default function Analytics() {
  const [analyticsData, setAnalyticsData] = useState<AnalyticsData | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchAnalytics();
  }, []);

  const fetchAnalytics = async () => {
    try {
      const data = await api.getAnalytics();
      const normalized: AnalyticsData = {
        ...data,
        topMovies: (data.topMovies || []).map((m: { title?: string; views?: number | string }) => ({
          title: String(m.title ?? ""),
          views: Number(m.views ?? 0),
        })),
      };
      setAnalyticsData(normalized);
    } catch (error: any) {
      console.error("Analytics fetch error:", error);
      toast.error("Failed to load analytics data");
    } finally {
      setIsLoading(false);
    }
  };

  // Calculate stats from real data
  const totalViews =
    analyticsData?.topMovies?.reduce((sum, movie) => sum + Number(movie.views ?? 0), 0) || 0;
  const totalUsers = analyticsData?.totalUsers || 0;
  const avgRating = analyticsData?.avgRating ?? 0;
  const trendingMovies = analyticsData?.topMovies?.filter(movie => movie.views > 0).length || 0;
  const downloadRate =
    totalUsers > 0 ? Math.round((totalViews / totalUsers) * 100) : 0; // views per user as a proxy for engagement

  if (isLoading) {
    return (
      <div className="space-y-8 animate-fade-in">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-32 bg-muted animate-pulse rounded-lg" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-80 bg-muted animate-pulse rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-fade-in">
      <div>
        <h1 className="text-3xl font-bold">Analytics</h1>
        <p className="text-muted-foreground mt-1">Track your platform's performance</p>
      </div>

      {/* Analytics Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatsCard
          title="Total Views"
          value={totalViews.toLocaleString()}
          icon={Eye}
          trend="+18% from last week"
          trendUp={true}
        />
        <StatsCard
          title="Download Rate"
          value={`${downloadRate}%`}
          icon={Download}
          trend="+5% from last week"
          trendUp={true}
        />
        <StatsCard
          title="Trending Movies"
          value={trendingMovies.toString()}
          icon={TrendingUp}
          trend={`+${Math.min(12, trendingMovies)} this week`}
          trendUp={true}
        />
        <StatsCard
          title="Avg. Rating"
          value={avgRating.toFixed(1)}
          icon={Star}
          trend="+0.2 from last month"
          trendUp={true}
        />
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="border-border/50 bg-card/50 backdrop-blur">
          <CardHeader>
            <CardTitle>User Activity</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-80">
              {analyticsData?.activity && analyticsData.activity.length > 0 ? (
                <div className="space-y-2">
                  <h4 className="text-sm font-medium mb-2">New Users (Last 14 Days)</h4>
                  {analyticsData.activity.map((item, index) => (
                    <div key={index} className="flex justify-between items-center p-2 bg-muted/50 rounded">
                      <span className="text-sm">{item.date}</span>
                      <span className="text-sm font-medium">{item.users} users</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="h-full flex items-center justify-center text-muted-foreground">
                  No user activity data available
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/50 bg-card/50 backdrop-blur">
          <CardHeader>
            <CardTitle>Top Movies</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-80">
              {analyticsData?.topMovies && analyticsData.topMovies.length > 0 ? (
                <div className="space-y-2">
                  <h4 className="text-sm font-medium mb-2">Most Viewed Movies</h4>
                  {analyticsData.topMovies.map((movie, index) => (
                    <div key={index} className="flex justify-between items-center p-2 bg-muted/50 rounded">
                      <span className="text-sm truncate flex-1">{movie.title}</span>
                      <span className="text-sm font-medium ml-2">{movie.views} views</span>
                    </div>
                  ))}
                </div>
              ) : analyticsData?.topMovies && analyticsData.topMovies.length === 0 ? (
                <div className="h-full flex items-center justify-center text-muted-foreground">
                  No movie view data available
                </div>
              ) : (
                <div className="h-full flex items-center justify-center text-muted-foreground">
                  <div className="text-center">
                    <p>Loading movies...</p>
                    <p className="text-sm mt-2">Check browser console for details</p>
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/50 bg-card/50 backdrop-blur">
          <CardHeader>
            <CardTitle>Download Trends</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-80">
              {analyticsData?.downloadTrends && analyticsData.downloadTrends.length > 0 ? (
                <div className="space-y-2">
                  <h4 className="text-sm font-medium mb-2">Downloads by Category (Last 6 Months)</h4>
                  {analyticsData.downloadTrends.map((trend, index) => (
                    <div key={index} className="p-2 bg-muted/50 rounded">
                      <div className="text-sm font-medium mb-1">{trend.month}</div>
                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <div>Action: {trend.action}</div>
                        <div>Drama: {trend.drama}</div>
                        <div>Comedy: {trend.comedy}</div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="h-full flex items-center justify-center text-muted-foreground">
                  No download trend data available
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/50 bg-card/50 backdrop-blur">
          <CardHeader>
            <CardTitle>User Demographics</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-80">
              {analyticsData?.demographics && analyticsData.demographics.length > 0 ? (
                <div className="space-y-2">
                  <h4 className="text-sm font-medium mb-2">User Age Distribution</h4>
                  {analyticsData.demographics.map((demo, index) => (
                    <div key={index} className="flex justify-between items-center p-2 bg-muted/50 rounded">
                      <span className="text-sm">{demo.name}</span>
                      <span className="text-sm font-medium">{demo.value} users</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="h-full flex items-center justify-center text-muted-foreground">
                  No demographic data available
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
