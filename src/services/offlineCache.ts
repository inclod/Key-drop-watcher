import { getDefaultEnabledPluginIds } from '../plugins/registry';
import type { AppSettings, GiveawayItem } from '../types/giveaway';

const KEYS = {
  CACHE_ITEMS: 'ldr_cached_giveaways_v1',
  LAST_SYNC: 'ldr_last_sync_v1',
  SEEN_IDS: 'ldr_seen_ids_v1',
  SAVED_IDS: 'ldr_saved_ids_v1',
  CLAIMED_IDS: 'ldr_claimed_ids_v1',
  SETTINGS: 'ldr_settings_v1',
} as const;

const MAX_CACHED_ITEMS = 100;

export const DEFAULT_SETTINGS: AppSettings = {
  darkMode: false,
  offlineCacheMode: false,
  batterySaverMode: true,
  lowRamMode: false,
  hapticFeedback: true,
  notificationsEnabled: true,
  syncIntervalMinutes: 0,
  enabledPluginIds: getDefaultEnabledPluginIds(),
  customPlugins: [],
};

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(KEYS.SETTINGS);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      enabledPluginIds: Array.isArray(parsed.enabledPluginIds)
        ? parsed.enabledPluginIds
        : DEFAULT_SETTINGS.enabledPluginIds,
      customPlugins: Array.isArray(parsed.customPlugins) ? parsed.customPlugins : [],
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(KEYS.SETTINGS, JSON.stringify(settings));
  } catch {
    // Ignore quota errors
  }
}

export function loadCachedGiveaways(): GiveawayItem[] {
  try {
    const raw = localStorage.getItem(KEYS.CACHE_ITEMS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCachedGiveaways(items: GiveawayItem[]): void {
  try {
    const bounded = items.slice(0, MAX_CACHED_ITEMS);
    localStorage.setItem(KEYS.CACHE_ITEMS, JSON.stringify(bounded));
    localStorage.setItem(KEYS.LAST_SYNC, new Date().toISOString());
  } catch {
    // Trim aggressively on low-storage devices
    try {
      localStorage.setItem(KEYS.CACHE_ITEMS, JSON.stringify(items.slice(0, 35)));
      localStorage.setItem(KEYS.LAST_SYNC, new Date().toISOString());
    } catch {
      // Ignore
    }
  }
}

export function loadLastSync(): string | null {
  try {
    return localStorage.getItem(KEYS.LAST_SYNC);
  } catch {
    return null;
  }
}

export function loadIdSet(key: 'seen' | 'saved' | 'claimed'): Set<string> {
  const storageKey =
    key === 'seen' ? KEYS.SEEN_IDS : key === 'saved' ? KEYS.SAVED_IDS : KEYS.CLAIMED_IDS;
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed) : new Set();
  } catch {
    return new Set();
  }
}

export function saveIdSet(key: 'seen' | 'saved' | 'claimed', ids: Set<string>): void {
  const storageKey =
    key === 'seen' ? KEYS.SEEN_IDS : key === 'saved' ? KEYS.SAVED_IDS : KEYS.CLAIMED_IDS;
  try {
    const arr = Array.from(ids).slice(-250);
    localStorage.setItem(storageKey, JSON.stringify(arr));
  } catch {
    // Ignore
  }
}

export function clearGiveawayCache(): void {
  try {
    localStorage.removeItem(KEYS.CACHE_ITEMS);
    localStorage.removeItem(KEYS.LAST_SYNC);
  } catch {
    // Ignore
  }
}

export function getCacheStats(): { itemCount: number; sizeKb: number; lastSync: string | null } {
  const raw = localStorage.getItem(KEYS.CACHE_ITEMS) || '';
  const items = loadCachedGiveaways();
  return {
    itemCount: items.length,
    sizeKb: Math.max(0, Math.round((raw.length * 2) / 1024)),
    lastSync: loadLastSync(),
  };
}
