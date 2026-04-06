import { Menu, Bell, User, LogOut } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { SidebarTrigger } from "@/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { useAuth } from "@/contexts/AuthContext";
import { api, type Notification } from "@/lib/api";
import { toast } from "sonner";

export function AdminTopbar() {
  const navigate = useNavigate();
  const { user, logout, refreshUser } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifLoading, setNotifLoading] = useState(false);

  const latestNotifications = useMemo(() => notifications.slice(0, 8), [notifications]);

  const refreshNotifications = async () => {
    try {
      setNotifLoading(true);
      const [items, unread] = await Promise.all([
        api.getNotifications(),
        api.getUnreadNotificationsCount(),
      ]);
      setNotifications(Array.isArray(items) ? items : []);
      setUnreadCount(Number(unread?.count || 0));
    } catch (e: any) {
      console.error("Failed to load notifications:", e);
    } finally {
      setNotifLoading(false);
    }
  };

  useEffect(() => {
    refreshNotifications();
  }, []);

  const handleLogout = async () => {
    try {
      await logout();
      toast.success("Logged out successfully");
      navigate("/admin/login");
    } catch (error) {
      toast.error("Failed to logout");
    }
  };

  const getUserInitials = () => {
    if (!user?.name) return "AD";
    return user.name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const openAvatarPicker = () => {
    fileInputRef.current?.click();
  };

  const onAvatarSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    try {
      setUploadingAvatar(true);
      await api.uploadAdminAvatar(file);
      await refreshUser();
      toast.success("Profile image updated");
    } catch (err: any) {
      toast.error(err?.message || "Failed to upload image");
    } finally {
      setUploadingAvatar(false);
    }
  };

  return (
    <header className="h-16 border-b border-border bg-card flex items-center justify-between px-3 sm:px-6 sticky top-0 z-10 backdrop-blur-sm bg-opacity-80">
      <div className="flex items-center gap-2 sm:gap-4 min-w-0">
        <SidebarTrigger className="hover:bg-muted rounded-lg p-2 transition-colors">
          <Menu className="h-5 w-5" />
        </SidebarTrigger>
        <h2 className="text-base sm:text-lg font-semibold truncate">Admin Panel</h2>
      </div>
      
      <div className="flex items-center gap-2 sm:gap-4">
        <DropdownMenu onOpenChange={(open) => { if (open) refreshNotifications(); }}>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="relative hover:bg-muted" aria-label="Notifications">
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-5 h-5 px-1 text-[10px] leading-5 text-primary-foreground bg-primary rounded-full text-center">
                  {unreadCount > 99 ? "99+" : unreadCount}
                </span>
              )}
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-[min(96vw,24rem)]">
            <DropdownMenuLabel className="flex items-center justify-between">
              <span>Notifications</span>
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8"
                  disabled={notifLoading || unreadCount === 0}
                  onClick={async (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    try {
                      await api.markAllNotificationsRead();
                      await refreshNotifications();
                      toast.success("All notifications marked as read");
                    } catch (err: any) {
                      toast.error("Failed to mark all as read");
                      console.error(err);
                    }
                  }}
                >
                  Mark all
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  className="h-8"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    refreshNotifications();
                  }}
                >
                  Refresh
                </Button>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            {notifLoading ? (
              <div className="px-3 py-6 text-sm text-muted-foreground">Loading...</div>
            ) : latestNotifications.length === 0 ? (
              <div className="px-3 py-6 text-sm text-muted-foreground">No notifications</div>
            ) : (
              latestNotifications.map((n) => (
                <DropdownMenuItem
                  key={n.id}
                  className={`flex flex-col items-start gap-1 whitespace-normal ${n.is_read ? "opacity-70" : ""}`}
                  onSelect={async (e) => {
                    e.preventDefault();
                    try {
                      if (!n.is_read) {
                        await api.markNotificationRead(n.id);
                      }
                      await refreshNotifications();
                    } catch (err: any) {
                      toast.error("Failed to update notification");
                      console.error(err);
                    }
                  }}
                >
                  <div className="w-full flex items-center justify-between gap-3">
                    <span className="font-medium">{n.title}</span>
                    {!n.is_read && <span className="h-2 w-2 rounded-full bg-primary" />}
                  </div>
                  <span className="text-xs text-muted-foreground line-clamp-2">{n.message}</span>
                  <span className="text-[11px] text-muted-foreground">
                    {n.created_at ? new Date(n.created_at).toLocaleString() : ""}
                  </span>
                </DropdownMenuItem>
              ))
            )}
          </DropdownMenuContent>
        </DropdownMenu>
        
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="flex items-center gap-2 hover:bg-muted">
              <Avatar className="h-8 w-8">
                {user?.avatarUrl ? <AvatarImage src={user.avatarUrl} alt={user?.name || "Admin"} /> : null}
                <AvatarFallback className="bg-primary text-primary-foreground">
                  {getUserInitials()}
                </AvatarFallback>
              </Avatar>
              <span className="hidden md:inline-block">{user?.name || "Admin"}</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuLabel>My Account</DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem>
              <User className="mr-2 h-4 w-4" />
              <span>Profile</span>
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={(e) => {
                e.preventDefault();
                openAvatarPicker();
              }}
              disabled={uploadingAvatar}
            >
              <span>{uploadingAvatar ? "Uploading..." : "Upload profile image"}</span>
            </DropdownMenuItem>
            <DropdownMenuItem onClick={handleLogout}>
              <LogOut className="mr-2 h-4 w-4" />
              <span>Logout</span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={onAvatarSelected}
        />
      </div>
    </header>
  );
}
