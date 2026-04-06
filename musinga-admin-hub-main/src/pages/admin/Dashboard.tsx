import { useEffect, useState } from "react";
import { Film, Users, Download, Activity } from "lucide-react";
import { StatsCard } from "@/components/admin/StatsCard";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { api, DashboardStats, Movie } from "@/lib/api";
import { toast } from "sonner";

export default function Dashboard() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentMovies, setRecentMovies] = useState<Movie[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [statsData, moviesData] = await Promise.all([
          api.getDashboardStats(),
          api.getMovies({ limit: 5 })
        ]);
        
        setStats(statsData);
        setRecentMovies(moviesData.items);
      } catch (error: any) {
        toast.error("Failed to load dashboard data");
        console.error("Dashboard error:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, []);

  if (isLoading) {
    return (
      <div className="space-y-6 sm:space-y-8 animate-fade-in">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="h-32 bg-muted animate-pulse rounded-lg" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {[...Array(2)].map((_, i) => (
            <div key={i} className="h-64 bg-muted animate-pulse rounded-lg" />
          ))}
        </div>
        <div className="h-64 bg-muted animate-pulse rounded-lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6 sm:space-y-8 animate-fade-in">
      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatsCard
          title="Total Movies"
          value={stats?.movies.toLocaleString() || "0"}
          icon={Film}
          trend="+12% from last month"
          trendUp={true}
        />
        <StatsCard
          title="Total Users"
          value={stats?.users.toLocaleString() || "0"}
          icon={Users}
          trend="+8% from last month"
          trendUp={true}
        />
        <StatsCard
          title="24h Views"
          value={stats?.views24h.toLocaleString() || "0"}
          icon={Download}
          trend="+23% from last month"
          trendUp={true}
        />
        <StatsCard
          title="30d Revenue"
          value={`$${stats?.revenue30d.toLocaleString() || "0"}`}
          icon={Activity}
          trend="-3% from last hour"
          trendUp={false}
        />
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="border-border/50 bg-card/50 backdrop-blur">
          <CardHeader>
            <CardTitle>Downloads Over Time</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64 flex items-center justify-center text-muted-foreground">
              Chart placeholder - Downloads trend visualization
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/50 bg-card/50 backdrop-blur">
          <CardHeader>
            <CardTitle>Popular Categories</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64 flex items-center justify-center text-muted-foreground">
              Chart placeholder - Category distribution
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Recent Uploads Table */}
      <Card className="border-border/50 bg-card/50 backdrop-blur">
        <CardHeader>
          <CardTitle>Recent Uploads</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="w-full overflow-x-auto">
            <Table className="min-w-[720px]">
              <TableHeader>
                <TableRow className="border-border hover:bg-transparent">
                  <TableHead className="min-w-[220px]">Title</TableHead>
                  <TableHead className="min-w-[120px]">Category</TableHead>
                  <TableHead className="min-w-[80px]">Year</TableHead>
                  <TableHead className="min-w-[90px]">Rating</TableHead>
                  <TableHead className="min-w-[120px]">Date Added</TableHead>
                  <TableHead className="min-w-[100px]">Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentMovies.map((movie) => (
                  <TableRow key={movie.id} className="border-border hover:bg-muted/50 transition-colors">
                    <TableCell className="font-medium whitespace-nowrap">{movie.title}</TableCell>
                    <TableCell className="whitespace-nowrap">{movie.category || 'N/A'}</TableCell>
                    <TableCell className="whitespace-nowrap">{movie.year || 'N/A'}</TableCell>
                    <TableCell className="whitespace-nowrap">{movie.rating || 'N/A'}</TableCell>
                    <TableCell className="whitespace-nowrap">{movie.created_at ? new Date(movie.created_at).toLocaleDateString() : 'N/A'}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary/10 text-primary">
                        Active
                      </span>
                    </TableCell>
                  </TableRow>
                ))}
                {recentMovies.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-muted-foreground">
                      No movies found
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
