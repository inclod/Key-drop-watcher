export type PlatformFilter = 'All' | 'Steam' | 'Lenovo / Gleam' | 'PC';
export type GiveawayPlatform = 'Steam' | 'Lenovo / Gleam' | 'PC';

export type RegionFilter = 'All' | 'Global' | 'Europe' | 'North America' | 'Asia-Pacific';
export type GiveawayRegion = 'Global' | 'Europe' | 'North America' | 'Asia-Pacific';

export type GiveawayStatus = 'Active' | 'Upcoming' | 'Limited';
export type SortMode = 'newest' | 'active' | 'title';
export type SyncIntervalMinutes = 0 | 30 | 60 | 120;

export interface GiveawayItem {
  id: string;
  gameTitle: string;
  headline: string;
  summary: string;
  threadUrl: string;
  claimUrl?: string;
  platform: GiveawayPlatform;
  region: GiveawayRegion;
  status: GiveawayStatus;
  publishedAt: string;
  sourceId: string;
  sourceName: string;
  worth?: string;
  imageUrl?: string;
}

export interface CustomPluginConfig {
  id: string;
  name: string;
  feedUrl: string;
  defaultPlatform: GiveawayPlatform;
  defaultRegion: GiveawayRegion;
  enabled: boolean;
}

export interface AppSettings {
  darkMode: boolean;
  offlineCacheMode: boolean;
  batterySaverMode: boolean;
  lowRamMode: boolean;
  hapticFeedback: boolean;
  notificationsEnabled: boolean;
  syncIntervalMinutes: SyncIntervalMinutes;
  enabledPluginIds: string[];
  customPlugins: CustomPluginConfig[];
}
