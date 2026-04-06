import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { toast } from "sonner";
import { API_BASE } from "@/config/api";
import { Facebook, Instagram, Youtube, MessageCircle, Twitter, Music2, Save, Loader } from "lucide-react";

interface SocialSettings {
  facebookUrl: string;
  instagramUrl: string;
  youtubeUrl: string;
  whatsappUrl: string;
  twitterUrl: string;
  tiktokUrl: string;
}

interface AdminSocialMediaSettingsProps {
  onSettingsSaved?: () => void;
}

export default function AdminSocialMediaSettings({ onSettingsSaved }: AdminSocialMediaSettingsProps) {
  const [settings, setSettings] = useState<SocialSettings>({
    facebookUrl: "",
    instagramUrl: "",
    youtubeUrl: "",
    whatsappUrl: "",
    twitterUrl: "",
    tiktokUrl: "",
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchSettings();
  }, []);

  const fetchSettings = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${API_BASE}/api/settings`);
      const data = await response.json();
      
      setSettings({
        facebookUrl: data.facebookUrl || "",
        instagramUrl: data.instagramUrl || "",
        youtubeUrl: data.youtubeUrl || "",
        whatsappUrl: data.whatsappUrl || "",
        twitterUrl: data.twitterUrl || "",
        tiktokUrl: data.tiktokUrl || "",
      });
    } catch (error) {
      console.error("Failed to fetch settings:", error);
      toast.error("Failed to load social media settings");
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (key: keyof SocialSettings, value: string) => {
    setSettings(prev => ({
      ...prev,
      [key]: value
    }));
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      
      const token = localStorage.getItem("token");
      const response = await fetch(`${API_BASE}/api/settings`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`,
        },
        body: JSON.stringify(settings),
      });

      if (!response.ok) {
        throw new Error("Failed to save settings");
      }

      toast.success("Social media settings updated successfully!");
      onSettingsSaved?.();
    } catch (error) {
      console.error("Failed to save settings:", error);
      toast.error("Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  const socialPlatforms = [
    {
      name: "Facebook",
      key: "facebookUrl" as const,
      icon: Facebook,
      placeholder: "https://facebook.com/yourpage",
      description: "Your Facebook page URL",
    },
    {
      name: "Instagram",
      key: "instagramUrl" as const,
      icon: Instagram,
      placeholder: "https://instagram.com/yourprofile",
      description: "Your Instagram profile URL",
    },
    {
      name: "YouTube",
      key: "youtubeUrl" as const,
      icon: Youtube,
      placeholder: "https://youtube.com/c/yourchannel",
      description: "Your YouTube channel URL",
    },
    {
      name: "Twitter/X",
      key: "twitterUrl" as const,
      icon: Twitter,
      placeholder: "https://twitter.com/yourprofile",
      description: "Your Twitter/X profile URL",
    },
    {
      name: "TikTok",
      key: "tiktokUrl" as const,
      icon: Music2,
      placeholder: "https://tiktok.com/@yourprofile",
      description: "Your TikTok profile URL",
    },
    {
      name: "WhatsApp",
      key: "whatsappUrl" as const,
      icon: MessageCircle,
      placeholder: "https://wa.me/1234567890",
      description: "Your WhatsApp number (format: https://wa.me/countrycodenumber)",
    },
  ];

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Social Media Settings</CardTitle>
          <CardDescription>Configure your social media links</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-8">
            <Loader className="animate-spin w-6 h-6" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Social Media Settings</CardTitle>
        <CardDescription>
          Configure your social media links. These will be used across the site for sharing and footer links.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-6">
          {socialPlatforms.map(({ name, key, icon: Icon, placeholder, description }) => (
            <div key={key} className="space-y-2">
              <div className="flex items-center gap-2">
                <Icon className="w-5 h-5" />
                <Label htmlFor={key} className="font-medium">{name}</Label>
              </div>
              <p className="text-xs text-muted-foreground">{description}</p>
              <Input
                id={key}
                placeholder={placeholder}
                value={settings[key]}
                onChange={(e) => handleInputChange(key, e.target.value)}
                className="font-mono text-sm"
              />
            </div>
          ))}

          <div className="pt-4 border-t">
            <Button
              onClick={handleSave}
              disabled={saving}
              className="w-full gap-2"
            >
              {saving ? (
                <>
                  <Loader className="w-4 h-4 animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save className="w-4 h-4" />
                  Save Social Media Settings
                </>
              )}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
