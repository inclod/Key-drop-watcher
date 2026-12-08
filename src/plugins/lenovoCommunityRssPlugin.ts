import type { GiveawayItem, GiveawayPlatform, GiveawayRegion } from '../types/giveaway';
import type { GiveawaySourcePlugin, PluginContext } from './types';

interface RssFeedItem {
  title: string;
  link: string;
  description: string;
  pubDate: string;
}

const GIVEAWAY_KEYWORDS = /\b(giveaway|key drop|game key|steam key|gleam|raffle|free game|voucher|sweepstake|win a copy|unlock)\b/i;

function detectPlatform(text: string): GiveawayPlatform {
  if (/\bsteam\b/i.test(text)) return 'Steam';
  if (/\bgleam|legion|gamesplanet\b/i.test(text)) return 'Lenovo / Gleam';
  return 'PC';
}

function detectRegion(text: string): GiveawayRegion {
  const lower = text.toLowerCase();
  if (lower.includes('europe') || lower.includes('emea') || lower.includes('uk/eu')) return 'Europe';
  if (lower.includes('north america') || lower.includes('us only') || lower.includes('usa')) return 'North America';
  if (lower.includes('asia') || lower.includes('apac')) return 'Asia-Pacific';
  return 'Global';
}

function extractGameTitle(title: string): string {
  const quoted = /"([^"]{2,60})"/.exec(title);
  if (quoted) return quoted[1];
  return title
    .replace(/\s*[-–|]\s*Giveaway.*$/i, '')
    .replace(/\s*Giveaway.*$/i, '')
    .replace(/\s*Community Livestream.*$/i, '')
    .trim() || title;
}

export const lenovoCommunityRssPlugin: GiveawaySourcePlugin = {
  id: 'lenovo-community-rss',
  name: 'Lenovo Community Forum RSS',
  description: 'Filters live Lenovo Legion Community forum threads locally on-device for new giveaways and livestream key drops.',
  version: '1.0.0',
  author: 'Core Module',
  defaultEnabled: true,
  supportedPlatforms: ['Steam', 'Lenovo / Gleam', 'PC'],
  supportedRegions: ['Global', 'Europe', 'North America', 'Asia-Pacific'],

  async fetchGiveaways(ctx: PluginContext): Promise<GiveawayItem[]> {
    const res = await fetch('/api/sources/lenovo-rss', { signal: ctx.signal });
    if (!res.ok) {
      throw new Error(`Lenovo RSS source returned ${res.status}`);
    }
    const data = (await res.json()) as { items?: RssFeedItem[] };
    const items = Array.isArray(data.items) ? data.items : [];

    return items
      .filter((item) => GIVEAWAY_KEYWORDS.test(`${item.title} ${item.description}`))
      .map((item) => {
        const combined = `${item.title} ${item.description}`;
        const gleamMatch = /https:\/\/gleam\.io\/[^\s\]")]+/i.exec(item.description);
        return {
          id: `lenovo-rss-${item.link}`,
          gameTitle: extractGameTitle(item.title),
          headline: item.title,
          summary: item.description.slice(0, 180) + (item.description.length > 180 ? '...' : ''),
          threadUrl: item.link,
          claimUrl: gleamMatch ? gleamMatch[0] : undefined,
          platform: detectPlatform(combined),
          region: detectRegion(combined),
          status: 'Active',
          publishedAt: Number.isNaN(Date.parse(item.pubDate))
            ? new Date().toISOString()
            : new Date(item.pubDate).toISOString(),
          sourceId: this.id,
          sourceName: 'Legion Forum RSS',
        };
      });
  },
};
