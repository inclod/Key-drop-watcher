import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BellRing,
  Bookmark,
  Layers,
  Package,
  RefreshCw,
  Settings as SettingsIcon,
  WifiOff,
  X,
} from 'lucide-react';
import { FilterBar } from './components/FilterBar';
import { GiveawayCard } from './components/GiveawayCard';
import { PluginsView } from './components/PluginsView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SettingsView } from './components/SettingsView';
import { useBatteryStatus } from './hooks/useBatteryStatus';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { usePWAInstall } from './hooks/usePWAInstall';
import { runEnabledPlugins } from './plugins/registry';
import type { PluginRunResult } from './plugins/types';
import {
  getNotificationPermission,
  notifyNewGiveaways,
  requestNotificationPermission,
  sendTestNotification,
  type NotificationStatus,
} from './services/notifications';
import {
  clearGiveawayCache,
  getCacheStats,
  loadCachedGiveaways,
  loadIdSet,
  loadSettings,
  saveCachedGiveaways,
  saveIdSet,
  saveSettings,
} from './services/offlineCache';
import type {
  AppSettings,
  CustomPluginConfig,
  GiveawayItem,
  PlatformFilter,
  RegionFilter,
  SortMode,
} from './types/giveaway';
import { triggerHaptic } from './utils/haptics';

type TabKey = 'drops' | 'saved' | 'plugins' | 'settings';

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [activeTab, setActiveTab] = useState<TabKey>('drops');

  const [giveaways, setGiveaways] = useState<GiveawayItem[]>(() => loadCachedGiveaways());
  const [savedIds, setSavedIds] = useState<Set<string>>(() => loadIdSet('saved'));
  const [claimedIds, setClaimedIds] = useState<Set<string>>(() => loadIdSet('claimed'));
  const seenIdsRef = useRef<Set<string>>(loadIdSet('seen'));

  const [searchQuery, setSearchQuery] = useState('');
  const [platformFilter, setPlatformFilter] = useState<PlatformFilter>('All');
  const [regionFilter, setRegionFilter] = useState<RegionFilter>('All');
  const [sortBy, setSortBy] = useState<SortMode>('newest');
  const [showFilters, setShowFilters] = useState(false);

  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [newDropsBanner, setNewDropsBanner] = useState<GiveawayItem[]>([]);
  const [lastRunResults, setLastRunResults] = useState<PluginRunResult[]>([]);
  const [visibleLimit, setVisibleLimit] = useState(15);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [installDismissed, setInstallDismissed] = useState(false);
  const [notificationPermission, setNotificationPermission] = useState<NotificationStatus>(() =>
    getNotificationPermission()
  );

  const isOnline = useOnlineStatus();
  const battery = useBatteryStatus();
  const { isInstallable, isInstalled } = usePWAInstall();

  // Sync dark mode and 32-bit low-RAM mode classes to <html>
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', settings.darkMode);
    root.classList.toggle('low-ram', settings.lowRamMode);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', settings.darkMode ? '#0B0E14' : '#f8fafc');
    }
    saveSettings(settings);
  }, [settings]);

  const updateSettings = useCallback(
    (patch: Partial<AppSettings>) => {
      setSettings((prev) => {
        const next = { ...prev, ...patch };
        triggerHaptic('toggle', next.hapticFeedback);
        return next;
      });
    },
    []
  );

  const syncFeeds = useCallback(
    async (isManual = false) => {
      if (settings.offlineCacheMode || !isOnline) {
        if (isManual) {
          setStatusNotice(
            settings.offlineCacheMode
              ? 'Offline Cache Mode is active. Turn it off in Settings to fetch live drops.'
              : 'No internet connection. Browsing cached giveaways.'
          );
          triggerHaptic('tap', settings.hapticFeedback);
        }
        return;
      }

      if (!isManual && settings.batterySaverMode && battery.isLowBattery) {
        return;
      }

      const controller = new AbortController();
      setIsSyncing(true);
      setSyncError(null);
      setStatusNotice(null);

      try {
        const { items, results } = await runEnabledPlugins(
          settings.enabledPluginIds,
          settings.customPlugins,
          {
            signal: controller.signal,
            lowBandwidth: settings.batterySaverMode || settings.lowRamMode,
          }
        );

        setLastRunResults(results);

        if (items.length > 0) {
          // Detect newly posted giveaways
          const hadPreviousSeen = seenIdsRef.current.size > 0;
          const newlyFound = items.filter((item) => !seenIdsRef.current.has(item.id));

          const nextSeen = new Set(seenIdsRef.current);
          for (const item of items) nextSeen.add(item.id);
          seenIdsRef.current = nextSeen;
          saveIdSet('seen', nextSeen);

          setGiveaways(items);
          saveCachedGiveaways(items);

          if (hadPreviousSeen && newlyFound.length > 0) {
            setNewDropsBanner(newlyFound);
            triggerHaptic('alert', settings.hapticFeedback);
            if (settings.notificationsEnabled) {
              void notifyNewGiveaways(newlyFound);
            }
          } else if (isManual) {
            triggerHaptic('success', settings.hapticFeedback);
          }
        } else {
          const anyError = results.find((r) => r.error)?.error;
          if (anyError) {
            setSyncError(`Could not refresh some sources (${anyError}). Showing cached drops.`);
          }
        }
      } catch (err) {
        setSyncError(err instanceof Error ? err.message : 'Sync failed. Showing offline cache.');
      } finally {
        setIsSyncing(false);
      }
    },
    [
      battery.isLowBattery,
      isOnline,
      settings.batterySaverMode,
      settings.customPlugins,
      settings.enabledPluginIds,
      settings.hapticFeedback,
      settings.lowRamMode,
      settings.notificationsEnabled,
      settings.offlineCacheMode,
    ]
  );

  // Initial lightweight fetch on mount (skipped if Offline Cache Mode is on)
  useEffect(() => {
    if (!settings.offlineCacheMode && isOnline) {
      void syncFeeds(false);
    }
  }, [settings.enabledPluginIds, settings.customPlugins.length]);

  // Battery-friendly visibility-aware background check
  useEffect(() => {
    if (settings.syncIntervalMinutes === 0) return;

    const intervalMs = settings.syncIntervalMinutes * 60_000;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible' && !settings.offlineCacheMode && isOnline) {
        void syncFeeds(false);
      }
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [isOnline, settings.offlineCacheMode, settings.syncIntervalMinutes, syncFeeds]);

  const handleToggleSave = useCallback(
    (id: string) => {
      triggerHaptic('tap', settings.hapticFeedback);
      setSavedIds((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        saveIdSet('saved', next);
        return next;
      });
    },
    [settings.hapticFeedback]
  );

  const handleToggleClaimed = useCallback(
    (id: string) => {
      triggerHaptic('success', settings.hapticFeedback);
      setClaimedIds((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        saveIdSet('claimed', next);
        return next;
      });
    },
    [settings.hapticFeedback]
  );

  const handleTogglePlugin = useCallback(
    (pluginId: string) => {
      triggerHaptic('toggle', settings.hapticFeedback);
      setSettings((prev) => {
        const exists = prev.enabledPluginIds.includes(pluginId);
        const nextIds = exists
          ? prev.enabledPluginIds.filter((id) => id !== pluginId)
          : [...prev.enabledPluginIds, pluginId];
        return { ...prev, enabledPluginIds: nextIds };
      });
    },
    [settings.hapticFeedback]
  );

  const handleAddCustomPlugin = useCallback(
    (plugin: CustomPluginConfig) => {
      triggerHaptic('success', settings.hapticFeedback);
      setSettings((prev) => ({
        ...prev,
        customPlugins: [...prev.customPlugins, plugin],
        enabledPluginIds: [...prev.enabledPluginIds, plugin.id],
      }));
    },
    [settings.hapticFeedback]
  );

  const handleRemoveCustomPlugin = useCallback(
    (pluginId: string) => {
      triggerHaptic('tap', settings.hapticFeedback);
      setSettings((prev) => ({
        ...prev,
        customPlugins: prev.customPlugins.filter((p) => p.id !== pluginId),
        enabledPluginIds: prev.enabledPluginIds.filter((id) => id !== pluginId),
      }));
    },
    [settings.hapticFeedback]
  );

  const handleRequestNotifications = useCallback(async () => {
    const status = await requestNotificationPermission();
    setNotificationPermission(status);
    if (status === 'granted') {
      updateSettings({ notificationsEnabled: true });
      void sendTestNotification();
    }
  }, [updateSettings]);

  const handleSendTestNotification = useCallback(async () => {
    let status = getNotificationPermission();
    if (status === 'default') {
      status = await requestNotificationPermission();
      setNotificationPermission(status);
    }
    if (status === 'granted') {
      const sent = await sendTestNotification();
      setStatusNotice(sent ? 'Test notification sent.' : 'Notification blocked by browser settings.');
    } else {
      setStatusNotice('Enable notifications in browser permissions to receive alerts.');
    }
  }, []);

  const handleClearCache = useCallback(() => {
    clearGiveawayCache();
    setGiveaways([]);
    setStatusNotice('Offline cache cleared.');
  }, []);

  const filteredGiveaways = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = giveaways.filter((item) => {
      if (activeTab === 'saved' && !savedIds.has(item.id)) return false;
      if (platformFilter !== 'All' && item.platform !== platformFilter) return false;
      if (regionFilter !== 'All' && item.region !== regionFilter) return false;
      if (q) {
        const hay = `${item.gameTitle} ${item.headline} ${item.summary} ${item.sourceName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === 'title') return a.gameTitle.localeCompare(b.gameTitle);
      if (sortBy === 'active') {
        const rank = (s: GiveawayItem['status']) => (s === 'Active' ? 0 : s === 'Limited' ? 1 : 2);
        const diff = rank(a.status) - rank(b.status);
        if (diff !== 0) return diff;
      }
      return Date.parse(b.publishedAt) - Date.parse(a.publishedAt);
    });

    return list;
  }, [activeTab, giveaways, platformFilter, regionFilter, savedIds, searchQuery, sortBy]);

  const pageSize = settings.lowRamMode ? 12 : 24;
  const displayedGiveaways = filteredGiveaways.slice(0, visibleLimit);
  const activeFilterCount = (platformFilter !== 'All' ? 1 : 0) + (regionFilter !== 'All' ? 1 : 0);
  const cacheStats = getCacheStats();
  const showCardImages = !settings.lowRamMode && !settings.batterySaverMode;
  const isOfflineMode = settings.offlineCacheMode || !isOnline;

  const switchTab = (tab: TabKey) => {
    triggerHaptic('tap', settings.hapticFeedback);
    setActiveTab(tab);
    setVisibleLimit(pageSize);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-[#0B0E14] text-slate-900 dark:text-slate-100">
      {/* Top Bar Contract: 3 zones, <= 52px mobile height */}
      <header className="sticky top-0 z-30 h-[52px] bg-white/90 dark:bg-[#0B0E14]/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 px-4 md:px-6 flex items-center justify-between gap-8">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            switchTab('drops');
          }}
          className="font-display text-base md:text-lg font-extrabold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0"
        >
          Legion Drop Radar
        </a>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium" aria-label="Primary navigation">
          {(
            [
              { id: 'drops', label: 'Drops' },
              { id: 'saved', label: `Saved (${savedIds.size})` },
              { id: 'plugins', label: 'Plugins' },
              { id: 'settings', label: 'Settings' },
            ] as const
          ).map((navItem) => (
            <button
              key={navItem.id}
              type="button"
              onClick={() => switchTab(navItem.id)}
              className={`min-h-[40px] whitespace-nowrap shrink-0 transition-colors ${
                activeTab === navItem.id
                  ? 'text-rose-600 dark:text-rose-400 font-semibold underline underline-offset-8 decoration-2'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-50'
              }`}
            >
              {navItem.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => void syncFeeds(true)}
            disabled={isSyncing}
            className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-60 active:scale-[0.98] transition-transform"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? 'Checking' : 'Refresh'}</span>
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main id="top" className="flex-1 w-full max-w-6xl mx-auto px-4 md:px-6 pt-4 pb-24 md:pb-10 space-y-4">
        {/* New Giveaway Alert Banner */}
        {newDropsBanner.length > 0 && (
          <div
            role="status"
            className="rounded-2xl border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-4 py-3 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <BellRing className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              <p className="text-xs sm:text-sm font-medium text-rose-950 dark:text-rose-100 truncate">
                {newDropsBanner.length} new drop{newDropsBanner.length > 1 ? 's' : ''}:{' '}
                {newDropsBanner.map((d) => d.gameTitle).join(', ')}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setNewDropsBanner([])}
              aria-label="Dismiss new drop alert"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center text-rose-700 dark:text-rose-300 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Offline / Battery / Notice inline strip */}
        {(isOfflineMode || statusNotice || syncError) && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] px-4 py-2.5 flex items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-300">
            <div className="flex items-center gap-2 min-w-0">
              {isOfflineMode && <WifiOff className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />}
              <span className="truncate">
                {syncError ||
                  statusNotice ||
                  (settings.offlineCacheMode
                    ? `Offline Cache Mode · ${cacheStats.itemCount} drops stored on phone`
                    : 'Offline · Showing cached drops')}
              </span>
            </div>
            {(statusNotice || syncError) && (
              <button
                type="button"
                onClick={() => {
                  setStatusNotice(null);
                  setSyncError(null);
                }}
                aria-label="Dismiss message"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        )}

        {/* Install prompt strip on Android Chromium if installable */}
        {isInstallable && !isInstalled && !installDismissed && activeTab === 'drops' && (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] px-4 py-3 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-slate-900 dark:text-slate-50">
                Install Legion Drop Radar on Android
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Standalone app with offline cache and zero desktop link.
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <PWAInstallButton
                compact
                onInteract={() => triggerHaptic('tap', settings.hapticFeedback)}
              />
              <button
                type="button"
                onClick={() => setInstallDismissed(true)}
                aria-label="Dismiss install banner"
                className="min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {(activeTab === 'drops' || activeTab === 'saved') && (
          <>
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h1 className="text-xl md:text-2xl font-bold text-slate-900 dark:text-slate-50 text-balance">
                  {activeTab === 'saved' ? 'Saved Giveaways' : 'Lenovo Legion & Steam Drops'}
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-nums mt-0.5">
                  {filteredGiveaways.length} drops · {settings.enabledPluginIds.length} active plugins
                  {cacheStats.lastSync
                    ? ` · Synced ${new Date(cacheStats.lastSync).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                    : ''}
                </p>
              </div>
            </div>

            <FilterBar
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              platform={platformFilter}
              onPlatformChange={(p) => {
                triggerHaptic('tap', settings.hapticFeedback);
                setPlatformFilter(p);
              }}
              region={regionFilter}
              onRegionChange={(r) => {
                triggerHaptic('tap', settings.hapticFeedback);
                setRegionFilter(r);
              }}
              sortBy={sortBy}
              onSortChange={(s) => {
                triggerHaptic('tap', settings.hapticFeedback);
                setSortBy(s);
              }}
              showFilters={showFilters}
              onToggleFilters={() => {
                triggerHaptic('tap', settings.hapticFeedback);
                setShowFilters((prev) => !prev);
              }}
              activeFilterCount={activeFilterCount}
            />

            {isSyncing && giveaways.length === 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4" aria-busy="true">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-44 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4 animate-pulse"
                  />
                ))}
              </div>
            ) : displayedGiveaways.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-8 text-center space-y-3">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                  {activeTab === 'saved'
                    ? 'No saved giveaways yet'
                    : 'No giveaways match your current filters'}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                  {activeTab === 'saved'
                    ? 'Tap the bookmark button on any game drop card to keep it handy offline.'
                    : 'Reset platform or region filters, or tap Refresh to check enabled plugins.'}
                </p>
                {(activeFilterCount > 0 || searchQuery) && (
                  <button
                    type="button"
                    onClick={() => {
                      setPlatformFilter('All');
                      setRegionFilter('All');
                      setSearchQuery('');
                    }}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold"
                  >
                    Reset Filters
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {displayedGiveaways.map((item) => (
                    <GiveawayCard
                      key={item.id}
                      item={item}
                      isSaved={savedIds.has(item.id)}
                      isClaimed={claimedIds.has(item.id)}
                      showImages={showCardImages}
                      onToggleSave={handleToggleSave}
                      onToggleClaimed={handleToggleClaimed}
                      onOpenLink={() => triggerHaptic('tap', settings.hapticFeedback)}
                    />
                  ))}
                </div>

                {filteredGiveaways.length > visibleLimit && (
                  <div className="pt-2 flex justify-center">
                    <button
                      type="button"
                      onClick={() => {
                        triggerHaptic('tap', settings.hapticFeedback);
                        setVisibleLimit((prev) => prev + pageSize);
                      }}
                      className="min-h-[44px] px-6 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] text-xs font-semibold text-slate-800 dark:text-slate-100"
                    >
                      Load more ({filteredGiveaways.length - visibleLimit} remaining)
                    </button>
                  </div>
                )}
              </>
            )}
          </>
        )}

        {activeTab === 'plugins' && (
          <PluginsView
            enabledPluginIds={settings.enabledPluginIds}
            customPlugins={settings.customPlugins}
            lastRunResults={lastRunResults}
            onTogglePlugin={handleTogglePlugin}
            onAddCustomPlugin={handleAddCustomPlugin}
            onRemoveCustomPlugin={handleRemoveCustomPlugin}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            settings={settings}
            battery={battery}
            notificationPermission={notificationPermission}
            cacheStats={cacheStats}
            onUpdateSettings={updateSettings}
            onRequestNotifications={() => void handleRequestNotifications()}
            onSendTestNotification={() => void handleSendTestNotification()}
            onClearCache={handleClearCache}
            onHapticTap={() => triggerHaptic('tap', settings.hapticFeedback)}
          />
        )}
      </main>

      {/* Mobile Fixed Thumb-Zone Bottom Tab Bar (58px height) */}
      <nav
        aria-label="Mobile bottom navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#0B0E14]/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 pb-safe"
      >
        <div className="grid grid-cols-4 h-[58px]">
          {(
            [
              { id: 'drops', label: 'Drops', icon: Package },
              { id: 'saved', label: 'Saved', icon: Bookmark },
              { id: 'plugins', label: 'Plugins', icon: Layers },
              { id: 'settings', label: 'Settings', icon: SettingsIcon },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => switchTab(tab.id)}
                className={`flex flex-col items-center justify-center min-h-[44px] transition-colors ${
                  active
                    ? 'text-rose-600 dark:text-rose-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] font-medium tracking-tight mt-0.5">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
