import type { CustomPluginConfig, GiveawayItem } from '../types/giveaway';
import { createCustomFeedPlugin } from './customRssPlugin';
import { gamerPowerSteamPlugin } from './gamerPowerSteamPlugin';
import { lenovoCommunityRssPlugin } from './lenovoCommunityRssPlugin';
import { lenovoDropsPlugin } from './lenovoDropsPlugin';
import type { GiveawaySourcePlugin, PluginContext, PluginRunResult } from './types';

const CORE_PLUGINS: GiveawaySourcePlugin[] = [
  lenovoDropsPlugin,
  lenovoCommunityRssPlugin,
  gamerPowerSteamPlugin,
];

export function getAllPlugins(customConfigs: CustomPluginConfig[]): GiveawaySourcePlugin[] {
  const customPlugins = customConfigs.map(createCustomFeedPlugin);
  return [...CORE_PLUGINS, ...customPlugins];
}

export function getDefaultEnabledPluginIds(): string[] {
  return CORE_PLUGINS.filter((p) => p.defaultEnabled).map((p) => p.id);
}

export async function runEnabledPlugins(
  enabledIds: string[],
  customConfigs: CustomPluginConfig[],
  ctx: PluginContext
): Promise<{ items: GiveawayItem[]; results: PluginRunResult[] }> {
  const activeSet = new Set(enabledIds);
  const plugins = getAllPlugins(customConfigs).filter((p) => activeSet.has(p.id));

  const results = await Promise.all(
    plugins.map(async (plugin): Promise<PluginRunResult> => {
      const start = performance.now();
      try {
        const items = await plugin.fetchGiveaways(ctx);
        return {
          pluginId: plugin.id,
          pluginName: plugin.name,
          items,
          durationMs: Math.round(performance.now() - start),
        };
      } catch (err) {
        return {
          pluginId: plugin.id,
          pluginName: plugin.name,
          items: [],
          error: err instanceof Error ? err.message : 'Plugin failed',
          durationMs: Math.round(performance.now() - start),
        };
      }
    })
  );

  const mergedMap = new Map<string, GiveawayItem>();
  for (const res of results) {
    for (const item of res.items) {
      const dedupeKey = `${item.threadUrl.toLowerCase()}::${item.gameTitle.toLowerCase()}`;
      if (!mergedMap.has(dedupeKey)) {
        mergedMap.set(dedupeKey, item);
      }
    }
  }

  return {
    items: Array.from(mergedMap.values()),
    results,
  };
}
