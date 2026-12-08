import React from 'react';
import { Bell, BatteryCharging, Cpu, Database, Moon, Sun, Trash2, Vibrate, WifiOff } from 'lucide-react';
import type { BatteryState } from '../hooks/useBatteryStatus';
import type { NotificationStatus } from '../services/notifications';
import type { AppSettings, SyncIntervalMinutes } from '../types/giveaway';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  settings: AppSettings;
  battery: BatteryState;
  notificationPermission: NotificationStatus;
  cacheStats: { itemCount: number; sizeKb: number; lastSync: string | null };
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onRequestNotifications: () => void;
  onSendTestNotification: () => void;
  onClearCache: () => void;
  onHapticTap: () => void;
}

const SYNC_OPTIONS: Array<{ value: SyncIntervalMinutes; label: string }> = [
  { value: 0, label: 'Manual Only (0 drain)' },
  { value: 30, label: 'Every 30 min' },
  { value: 60, label: 'Every 60 min' },
  { value: 120, label: 'Every 2 hours' },
];

interface ToggleRowProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  checked: boolean;
  onToggle: () => void;
}

const ToggleRow: React.FC<ToggleRowProps> = ({ icon, title, description, checked, onToggle }) => (
  <div className="flex items-center justify-between gap-4 py-3.5 border-b border-slate-100 dark:border-slate-800/80 last:border-b-0">
    <div className="flex items-start gap-3 min-w-0">
      <div className="mt-0.5 text-slate-600 dark:text-slate-300 shrink-0">{icon}</div>
      <div className="min-w-0">
        <div className="text-sm font-semibold text-slate-900 dark:text-slate-50">{title}</div>
        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">{description}</p>
      </div>
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={title}
      onClick={onToggle}
      className={`min-h-[44px] min-w-[72px] px-3 rounded-xl text-xs font-semibold transition-colors shrink-0 ${
        checked
          ? 'bg-rose-600 text-white'
          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
      }`}
    >
      {checked ? 'On' : 'Off'}
    </button>
  </div>
);

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  battery,
  notificationPermission,
  cacheStats,
  onUpdateSettings,
  onRequestNotifications,
  onSendTestNotification,
  onClearCache,
  onHapticTap,
}) => {
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-50">Settings</h2>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Tune display theme, offline cache storage, battery drain limits, and device alerts.
        </p>
      </div>

      {/* Appearance & Feedback */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] px-4">
        <ToggleRow
          icon={settings.darkMode ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
          title="Dark Mode"
          description="High-contrast dark palette optimized for OLED and night browsing."
          checked={settings.darkMode}
          onToggle={() => onUpdateSettings({ darkMode: !settings.darkMode })}
        />
        <ToggleRow
          icon={<Vibrate className="w-5 h-5" />}
          title="Haptic Feedback"
          description="Subtle vibration confirmation on taps, saves, and newly detected drops."
          checked={settings.hapticFeedback}
          onToggle={() => onUpdateSettings({ hapticFeedback: !settings.hapticFeedback })}
        />
      </section>

      {/* Battery & 32-Bit Optimization */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4 space-y-3">
        <ToggleRow
          icon={<BatteryCharging className="w-5 h-5" />}
          title="Battery Saver Mode"
          description={
            battery.supported
              ? `Pauses auto-sync under 20% battery and skips heavy thumbnails (Battery: ${battery.levelPercent}%${battery.charging ? ', Charging' : ''}).`
              : 'Pauses background polling when low on power and skips heavy thumbnails.'
          }
          checked={settings.batterySaverMode}
          onToggle={() => onUpdateSettings({ batterySaverMode: !settings.batterySaverMode })}
        />
        <ToggleRow
          icon={<Cpu className="w-5 h-5" />}
          title="32-Bit Low-RAM Mode"
          description="Disables blur layers, animations, and images while paginating lists for older smartphones."
          checked={settings.lowRamMode}
          onToggle={() => onUpdateSettings({ lowRamMode: !settings.lowRamMode })}
        />

        <div className="pt-2 space-y-2">
          <label htmlFor="sync-interval" className="block text-sm font-semibold text-slate-900 dark:text-slate-50">
            Background Check Interval (Foreground Only)
          </label>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Checks pause automatically when the screen is off or the app is minimized.
          </p>
          <div className="grid grid-cols-2 gap-2 pt-1">
            {SYNC_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onUpdateSettings({ syncIntervalMinutes: opt.value })}
                className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold text-left transition-colors ${
                  settings.syncIntervalMinutes === opt.value
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Notifications */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4 space-y-3">
        <ToggleRow
          icon={<Bell className="w-5 h-5" />}
          title="New Giveaway Alerts"
          description={`Permission status: ${notificationPermission}. Notifies you when a new Steam drop is detected.`}
          checked={settings.notificationsEnabled}
          onToggle={() => onUpdateSettings({ notificationsEnabled: !settings.notificationsEnabled })}
        />
        <div className="flex flex-wrap gap-2 pt-1">
          {notificationPermission !== 'granted' && notificationPermission !== 'unsupported' && (
            <button
              type="button"
              onClick={() => {
                onHapticTap();
                onRequestNotifications();
              }}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold"
            >
              Allow Notifications
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onHapticTap();
              onSendTestNotification();
            }}
            className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold"
          >
            Test Notification
          </button>
        </div>
      </section>

      {/* Offline Cache Mode */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4 space-y-3">
        <ToggleRow
          icon={<WifiOff className="w-5 h-5" />}
          title="Offline Cache Mode"
          description="Browse saved giveaways strictly from local phone storage with zero cellular data requests."
          checked={settings.offlineCacheMode}
          onToggle={() => onUpdateSettings({ offlineCacheMode: !settings.offlineCacheMode })}
        />

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800/80">
          <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 font-mono-nums">
            <Database className="w-4 h-4 text-slate-400" />
            <span>{cacheStats.itemCount} drops cached</span>
            <span aria-hidden="true">·</span>
            <span>{cacheStats.sizeKb} KB</span>
          </div>
          <button
            type="button"
            onClick={() => {
              onHapticTap();
              onClearCache();
            }}
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear Cache</span>
          </button>
        </div>
      </section>

      {/* Android PWA Install */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4 space-y-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">Install Standalone App</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Run directly on your Android phone with offline caching and no desktop connection required.
          </p>
        </div>
        <PWAInstallButton onInteract={onHapticTap} />
      </section>
    </div>
  );
};
