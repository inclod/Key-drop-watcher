import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { getAllPlugins } from '../plugins/registry';
import type { PluginRunResult } from '../plugins/types';
import type { CustomPluginConfig, GiveawayPlatform, GiveawayRegion } from '../types/giveaway';

interface PluginsViewProps {
  enabledPluginIds: string[];
  customPlugins: CustomPluginConfig[];
  lastRunResults: PluginRunResult[];
  onTogglePlugin: (id: string) => void;
  onAddCustomPlugin: (plugin: CustomPluginConfig) => void;
  onRemoveCustomPlugin: (id: string) => void;
}

export const PluginsView: React.FC<PluginsViewProps> = ({
  enabledPluginIds,
  customPlugins,
  lastRunResults,
  onTogglePlugin,
  onAddCustomPlugin,
  onRemoveCustomPlugin,
}) => {
  const [name, setName] = useState('');
  const [feedUrl, setFeedUrl] = useState('');
  const [defaultPlatform, setDefaultPlatform] = useState<GiveawayPlatform>('Steam');
  const [defaultRegion, setDefaultRegion] = useState<GiveawayRegion>('Global');
  const [formError, setFormError] = useState('');

  const allPlugins = getAllPlugins(customPlugins);
  const resultMap = new Map(lastRunResults.map((r) => [r.pluginId, r]));
  const enabledSet = new Set(enabledPluginIds);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const trimmedName = name.trim();
    const trimmedUrl = feedUrl.trim();
    if (!trimmedName || !trimmedUrl) {
      setFormError('Enter both a plugin name and a valid RSS or JSON feed URL.');
      return;
    }
    try {
      const parsed = new URL(trimmedUrl);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        setFormError('Feed URL must start with https:// or http://.');
        return;
      }
    } catch {
      setFormError('Enter a valid URL starting with https://.');
      return;
    }

    onAddCustomPlugin({
      id: `custom-${Date.now()}`,
      name: trimmedName,
      feedUrl: trimmedUrl,
      defaultPlatform,
      defaultRegion,
      enabled: true,
    });
    setName('');
    setFeedUrl('');
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-lg font-bold text-slate-900 dark:text-slate-50">
          Modular Source Plugins
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Enable only the feeds you want to check on-device. Disabling unused plugins reduces mobile data and battery use.
        </p>
      </div>

      <div className="space-y-3">
        {allPlugins.map((plugin) => {
          const isEnabled = enabledSet.has(plugin.id);
          const stats = resultMap.get(plugin.id);
          const isCustom = plugin.id.startsWith('custom-');

          return (
            <div
              key={plugin.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4 flex items-start justify-between gap-4"
            >
              <div className="space-y-1 min-w-0">
                <div className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-1.5">
                  <span>{plugin.author}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-nums">v{plugin.version}</span>
                  {stats && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className={stats.error ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'}>
                        {stats.error ? `Error: ${stats.error}` : `${stats.items.length} drops (${stats.durationMs}ms)`}
                      </span>
                    </>
                  )}
                </div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
                  {plugin.name}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {plugin.description}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {isCustom && (
                  <button
                    type="button"
                    onClick={() => onRemoveCustomPlugin(plugin.id)}
                    aria-label={`Remove ${plugin.name}`}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 dark:hover:text-rose-400"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  role="switch"
                  aria-checked={isEnabled}
                  aria-label={`Toggle ${plugin.name}`}
                  onClick={() => onTogglePlugin(plugin.id)}
                  className={`min-h-[44px] px-3 flex items-center justify-center rounded-xl transition-colors ${
                    isEnabled
                      ? 'bg-rose-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  } text-xs font-semibold whitespace-nowrap`}
                >
                  {isEnabled ? 'Enabled' : 'Disabled'}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4 space-y-4"
      >
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50">
            Add Custom Feed Plugin
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Attach any public RSS 2.0 or JSON giveaway feed without recompiling the app.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Plugin name (e.g. Indie Drops RSS)"
            className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
          />
          <input
            type="url"
            value={feedUrl}
            onChange={(e) => setFeedUrl(e.target.value)}
            placeholder="https://example.com/giveaways/rss"
            className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
          />
          <select
            value={defaultPlatform}
            onChange={(e) => setDefaultPlatform(e.target.value as GiveawayPlatform)}
            aria-label="Default platform"
            className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
          >
            <option value="Steam">Steam</option>
            <option value="Lenovo / Gleam">Lenovo / Gleam</option>
            <option value="PC">PC</option>
          </select>
          <select
            value={defaultRegion}
            onChange={(e) => setDefaultRegion(e.target.value as GiveawayRegion)}
            aria-label="Default region"
            className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
          >
            <option value="Global">Global</option>
            <option value="Europe">Europe</option>
            <option value="North America">North America</option>
            <option value="Asia-Pacific">Asia-Pacific</option>
          </select>
        </div>

        {formError && (
          <p className="text-xs font-medium text-rose-600 dark:text-rose-400">{formError}</p>
        )}

        <button
          type="submit"
          className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          <span>Register Feed Plugin</span>
        </button>
      </form>
    </div>
  );
};
