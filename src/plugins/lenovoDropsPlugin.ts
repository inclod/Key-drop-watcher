import type { GiveawayItem } from '../types/giveaway';
import type { GiveawaySourcePlugin, PluginContext } from './types';

interface LenovoRawItem {
  id: string;
  gameTitle: string;
  headline: string;
  summary: string;
  threadUrl: string;
  claimUrl?: string;
  platform: 'Steam' | 'Lenovo / Gleam' | 'PC';
  region: 'Global' | 'Europe' | 'North America' | 'Asia-Pacific';
  status: 'Active' | 'Upcoming' | 'Limited';
  publishedAt: string;
  imageUrl?: string;
}

export const lenovoDropsPlugin: GiveawaySourcePlugin = {
  id: 'lenovo-legion-drops',
  name: 'Lenovo Legion Key Drops',
  description: 'Tracks official Lenovo Legion Gaming Community Steam key voucher drops and giveaway events.',
  version: '1.0.0',
  author: 'Core Module',
  defaultEnabled: true,
  supportedPlatforms: ['Steam', 'Lenovo / Gleam', 'PC'],
  supportedRegions: ['Global', 'Europe', 'North America', 'Asia-Pacific'],

  async fetchGiveaways(ctx: PluginContext): Promise<GiveawayItem[]> {
    const res = await fetch('/api/sources/lenovo-drops', { signal: ctx.signal });
    if (!res.ok) {
      throw new Error(`Lenovo drops source returned ${res.status}`);
    }
    const data = (await res.json()) as { items?: LenovoRawItem[] };
    const rawItems = Array.isArray(data.items) ? data.items : [];

    return rawItems.map((item) => ({
      id: item.id,
      gameTitle: item.gameTitle,
      headline: item.headline,
      summary: item.summary,
      threadUrl: item.threadUrl,
      claimUrl: item.claimUrl,
      platform: item.platform,
      region: item.region,
      status: item.status,
      publishedAt: item.publishedAt,
      sourceId: this.id,
      sourceName: 'Lenovo Legion Drops',
      worth: 'Free Steam Key',
      imageUrl: ctx.lowBandwidth ? undefined : item.imageUrl,
    }));
  },
};
