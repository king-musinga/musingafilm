import { useQuery } from "@tanstack/react-query";
import apiService from "@/services/api";

export interface PublicSettings {
  adsEnabled: boolean | null;
  adProvider: string | null;
  adBannerUrl: string | null;
  adVideoUrl: string | null;
  adFrequency: number | null;
}

export function usePublicSettings() {
  return useQuery<PublicSettings>({
    queryKey: ["publicSettings"],
    queryFn: () => apiService.getPublicSettings(),
    staleTime: 60_000,
    gcTime: 5 * 60_000,
  });
}
