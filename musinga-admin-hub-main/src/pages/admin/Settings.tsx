import { useState, useEffect } from "react";
import { Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api } from "@/lib/api";
import { alertError, alertSuccess } from "@/lib/sweetalert";

interface SettingsData {
  siteName: string | null;
  siteUrl: string | null;
  adminEmail: string | null;
  registrationEnabled: boolean | null;
  emailNotifications: boolean | null;
  downloadTracking: boolean | null;
  maintenanceMode: boolean | null;
  maxLoginAttempts: number | null;
  sessionTimeout: number | null;
  twoFactorRequired: boolean | null;
  maxFileSize: number | null;
  allowedFormats: string | null;
  adsEnabled: boolean | null;
  adProvider: string | null;
  adBannerUrl: string | null;
  adVideoUrl: string | null;
  adFrequency: number | null;
}

export default function Settings() {
  const [settings, setSettings] = useState<SettingsData>({
    siteName: null,
    siteUrl: null,
    adminEmail: null,
    registrationEnabled: null,
    emailNotifications: null,
    downloadTracking: null,
    maintenanceMode: null,
    maxLoginAttempts: null,
    sessionTimeout: null,
    twoFactorRequired: null,
    maxFileSize: null,
    allowedFormats: null,
    adsEnabled: null,
    adProvider: null,
    adBannerUrl: null,
    adVideoUrl: null,
    adFrequency: null,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      const data = await api.getSettings();
      setSettings(data);
    } catch (error: any) {
      await alertError("Failed to load settings", error?.message);
      console.error("Settings fetch error:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await api.updateSettings(settings);
      await alertSuccess("Settings saved successfully");
    } catch (error: any) {
      await alertError("Failed to save settings", error?.message);
      console.error("Settings save error:", error);
    } finally {
      setIsSaving(false);
    }
  };

  const updateSetting = (key: keyof SettingsData, value: any) => {
    setSettings(prev => ({ ...prev, [key]: value }));
  };

  if (isLoading) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {[...Array(6)].map((_, i) => (
            <div key={i} className="h-64 bg-muted animate-pulse rounded-lg" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-3xl font-bold">Settings</h1>
        <p className="text-muted-foreground mt-1">Manage your platform configuration</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* General Settings */}
        <Card className="border-border/50 bg-card/50 backdrop-blur">
          <CardHeader>
            <CardTitle>General Settings</CardTitle>
            <CardDescription>Configure basic platform settings</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="siteName">Site Name</Label>
              <Input 
                id="siteName" 
                value={settings.siteName || ''} 
                onChange={(e) => updateSetting('siteName', e.target.value)}
                className="bg-secondary border-border" 
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="siteUrl">Site URL</Label>
              <Input 
                id="siteUrl" 
                value={settings.siteUrl || ''} 
                onChange={(e) => updateSetting('siteUrl', e.target.value)}
                className="bg-secondary border-border" 
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="adminEmail">Admin Email</Label>
              <Input 
                id="adminEmail" 
                value={settings.adminEmail || ''} 
                onChange={(e) => updateSetting('adminEmail', e.target.value)}
                className="bg-secondary border-border" 
              />
            </div>
          </CardContent>
        </Card>

        {/* Feature Toggles */}
        <Card className="border-border/50 bg-card/50 backdrop-blur">
          <CardHeader>
            <CardTitle>Features</CardTitle>
            <CardDescription>Enable or disable platform features</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>User Registration</Label>
                <p className="text-sm text-muted-foreground">Allow new users to register</p>
              </div>
              <Switch 
                checked={settings.registrationEnabled || false} 
                onCheckedChange={(checked) => updateSetting('registrationEnabled', checked)}
              />
            </div>
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Email Notifications</Label>
                <p className="text-sm text-muted-foreground">Send email notifications to users</p>
              </div>
              <Switch 
                checked={settings.emailNotifications || false} 
                onCheckedChange={(checked) => updateSetting('emailNotifications', checked)}
              />
            </div>
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Download Tracking</Label>
                <p className="text-sm text-muted-foreground">Track movie downloads</p>
              </div>
              <Switch 
                checked={settings.downloadTracking || false} 
                onCheckedChange={(checked) => updateSetting('downloadTracking', checked)}
              />
            </div>
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Maintenance Mode</Label>
                <p className="text-sm text-muted-foreground">Put site in maintenance mode</p>
              </div>
              <Switch 
                checked={settings.maintenanceMode || false} 
                onCheckedChange={(checked) => updateSetting('maintenanceMode', checked)}
              />
            </div>
          </CardContent>
        </Card>

        {/* Ads Settings */}
        <Card className="border-border/50 bg-card/50 backdrop-blur">
          <CardHeader>
            <CardTitle>Advertisement Settings</CardTitle>
            <CardDescription>Configure advertisement display</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Enable Ads</Label>
                <p className="text-sm text-muted-foreground">Show advertisements on platform</p>
              </div>
              <Switch 
                checked={settings.adsEnabled || false} 
                onCheckedChange={(checked) => updateSetting('adsEnabled', checked)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="adProvider">Ad Provider</Label>
              <Select value={settings.adProvider || ''} onValueChange={(value) => updateSetting('adProvider', value)}>
                <SelectTrigger className="bg-secondary border-border">
                  <SelectValue placeholder="Select ad provider" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="google">Google AdSense</SelectItem>
                  <SelectItem value="amazon">Amazon Associates</SelectItem>
                  <SelectItem value="custom">Custom Ads</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="adBannerUrl">Banner Ad URL</Label>
              <Input 
                id="adBannerUrl" 
                value={settings.adBannerUrl || ''} 
                onChange={(e) => updateSetting('adBannerUrl', e.target.value)}
                placeholder="https://example.com/ad-banner.jpg"
                className="bg-secondary border-border" 
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="adVideoUrl">Video Ad URL</Label>
              <Input 
                id="adVideoUrl" 
                value={settings.adVideoUrl || ''} 
                onChange={(e) => updateSetting('adVideoUrl', e.target.value)}
                placeholder="https://example.com/ad-video.mp4"
                className="bg-secondary border-border" 
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="adFrequency">Ad Frequency (minutes)</Label>
              <Input 
                id="adFrequency" 
                type="number" 
                value={settings.adFrequency || 10} 
                onChange={(e) => updateSetting('adFrequency', Number(e.target.value))}
                className="bg-secondary border-border" 
              />
            </div>
          </CardContent>
        </Card>

        {/* Security Settings */}
        <Card className="border-border/50 bg-card/50 backdrop-blur">
          <CardHeader>
            <CardTitle>Security</CardTitle>
            <CardDescription>Configure security settings</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="maxLoginAttempts">Max Login Attempts</Label>
              <Input 
                id="maxLoginAttempts" 
                type="number" 
                value={settings.maxLoginAttempts || 5} 
                onChange={(e) => updateSetting('maxLoginAttempts', Number(e.target.value))}
                className="bg-secondary border-border" 
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="sessionTimeout">Session Timeout (minutes)</Label>
              <Input 
                id="sessionTimeout" 
                type="number" 
                value={settings.sessionTimeout || 30} 
                onChange={(e) => updateSetting('sessionTimeout', Number(e.target.value))}
                className="bg-secondary border-border" 
              />
            </div>
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label>Two-Factor Authentication</Label>
                <p className="text-sm text-muted-foreground">Require 2FA for admin accounts</p>
              </div>
              <Switch 
                checked={settings.twoFactorRequired || false} 
                onCheckedChange={(checked) => updateSetting('twoFactorRequired', checked)}
              />
            </div>
          </CardContent>
        </Card>

        {/* Upload Settings */}
        <Card className="border-border/50 bg-card/50 backdrop-blur">
          <CardHeader>
            <CardTitle>Upload Settings</CardTitle>
            <CardDescription>Configure upload limits and formats</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="maxFileSize">Max File Size (MB)</Label>
              <Input 
                id="maxFileSize" 
                type="number" 
                value={settings.maxFileSize || 500} 
                onChange={(e) => updateSetting('maxFileSize', Number(e.target.value))}
                className="bg-secondary border-border" 
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="allowedFormats">Allowed Formats</Label>
              <Input 
                id="allowedFormats" 
                value={settings.allowedFormats || ''} 
                onChange={(e) => updateSetting('allowedFormats', e.target.value)}
                placeholder="mp4, mkv, avi"
                className="bg-secondary border-border" 
              />
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex justify-end">
        <Button 
          onClick={handleSave}
          disabled={isSaving}
          className="bg-gradient-to-r from-primary to-accent hover:opacity-90 transition-all"
        >
          <Save className="mr-2 h-4 w-4" />
          {isSaving ? 'Saving...' : 'Save Settings'}
        </Button>
      </div>
    </div>
  );
}
