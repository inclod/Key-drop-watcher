import type { GiveawayItem, GiveawayRegion } from '../types/giveaway';
import type { GiveawaySourcePlugin, PluginContext } from './types';

interface GamerPowerRaw {
  id: string;
  title: string;
  worth: string;
  description: string;
  open_giveaway_url: string;
  published_date: string;
  platforms: string;
  status: string;
  thumbnail: string;
}

function cleanGameName(title: string): string {
  return title
    .replace(/\s*\(Steam\)\s*Giveaway$/i, '')
    .replace(/\s*Steam\s*Giveaway$/i, '')
    .replace(/\s*Giveaway$/i, '')
    .trim();
}

function inferRegion(text: string): GiveawayRegion {
  const lower = text.toLowerCase();
  if (lower.includes('europe')) return 'Europe';
  if (lower.includes('north america') || lower.includes('usa')) return 'North America';
  if (lower.includes('asia')) return 'Asia-Pacific';
  return 'Global';
}

export const gamerPowerSteamPlugin: GiveawaySourcePlugin = {
  id: 'gamerpower-steam',
  name: 'Steam Community Giveaways',
  description: 'Optional plugin tracking active Steam key & freebie giveaways across PC communities.',
  version: '1.0.0',
  author: 'Community Plugin',
  defaultEnabled: false,
  supportedPlatforms: ['Steam'],
  supportedRegions: ['Global', 'Europe', 'North America', 'Asia-Pacific'],

  async fetchGiveaways(ctx: PluginContext): Promise<GiveawayItem[]> {
    const res = await fetch('/api/sources/gamerpower', { signal: ctx.signal });
    if (!res.ok) {
      throw new Error(`Steam community feed returned ${res.status}`);
    }
    const data = (await res.json()) as { items?: GamerPowerRaw[] };
    const items = Array.isArray(data.items) ? data.items : [];

    return items.map((g) => ({
      id: `gp-${g.id}`,
      gameTitle: cleanGameName(g.title),
      headline: g.title,
      summary: g.description.slice(0, 170) + (g.description.length > 170 ? '...' : ''),
      threadUrl: g.open_giveaway_url,
      claimUrl: g.open_giveaway_url,
      platform: 'Steam',
      region: inferRegion(`${g.title} ${g.description}`),
      status: g.status.toLowerCase() === 'active' ? 'Active' : 'Limited',
      publishedAt: Number.isNaN(Date.parse(g.published_date))
        ? new Date().toISOString()
        : new Date(g.published_date).toISOString(),
      sourceId: this.id,
      sourceName: 'Steam Giveaways',
      worth: g.worth && g.worth !== 'N/A' ? g.worth : 'Free',
      imageUrl: ctx.lowBandwidth ? undefined : g.thumbnail || undefined,
    }));
  },
};
