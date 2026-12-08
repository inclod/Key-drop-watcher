import type { CustomPluginConfig, GiveawayItem } from '../types/giveaway';
import type { GiveawaySourcePlugin, PluginContext } from './types';

interface CustomFeedEntry {
  title?: string;
  link?: string;
  url?: string;
  description?: string;
  summary?: string;
  pubDate?: string;
  published_date?: string;
}

export function createCustomFeedPlugin(config: CustomPluginConfig): GiveawaySourcePlugin {
  return {
    id: config.id,
    name: config.name,
    description: `Custom feed plugin (${config.feedUrl})`,
    version: '1.0.0',
    author: 'User Plugin',
    defaultEnabled: config.enabled,
    supportedPlatforms: [config.defaultPlatform],
    supportedRegions: [config.defaultRegion],

    async fetchGiveaways(ctx: PluginContext): Promise<GiveawayItem[]> {
      const encoded = encodeURIComponent(config.feedUrl);
      const res = await fetch(`/api/sources/custom?url=${encoded}`, { signal: ctx.signal });
      if (!res.ok) {
        throw new Error(`Custom feed returned ${res.status}`);
      }
      const data = (await res.json()) as { items?: CustomFeedEntry[] };
      const list = Array.isArray(data.items) ? data.items : [];

      return list
        .filter((entry) => entry.title && (entry.link || entry.url))
        .map((entry, idx) => {
          const threadUrl = String(entry.link || entry.url);
          const title = String(entry.title);
          const desc = String(entry.description || entry.summary || 'External community giveaway thread.');
          const rawDate = entry.pubDate || entry.published_date || '';
          return {
            id: `${config.id}-${idx}-${threadUrl}`,
            gameTitle: title.slice(0, 80),
            headline: title,
            summary: desc.slice(0, 170),
            threadUrl,
            platform: config.defaultPlatform,
            region: config.defaultRegion,
            status: 'Active',
            publishedAt: rawDate && !Number.isNaN(Date.parse(rawDate))
              ? new Date(rawDate).toISOString()
              : new Date().toISOString(),
            sourceId: config.id,
            sourceName: config.name,
          };
        });
    },
  };
}
