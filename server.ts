import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const FETCH_TIMEOUT_MS = 6000;
const CACHE_TTL_MS = 60_000;

interface CacheEntry {
  expiresAt: number;
  payload: unknown;
}

const microCache = new Map<string, CacheEntry>();

function getCached<T>(key: string): T | null {
  const entry = microCache.get(key);
  if (entry && entry.expiresAt > Date.now()) {
    return entry.payload as T;
  }
  if (entry) microCache.delete(key);
  return null;
}

function setCached(key: string, payload: unknown): void {
  if (microCache.size > 20) {
    const oldest = microCache.keys().next().value;
    if (oldest) microCache.delete(oldest);
  }
  microCache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, payload });
}

function decodeHtml(str: string): string {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x2F;/g, '/')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isPublicHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.endsWith('.local') ||
      /^10\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      /^169\.254\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function fetchText(url: string): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'LegionDropRadar/1.0 (Mobile PWA Feed Reader)',
        Accept: 'text/html,application/xhtml+xml,application/xml,application/json;q=0.9,*/*;q=0.8',
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

interface RawDropItem {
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

function inferRegion(text: string): RawDropItem['region'] {
  const lower = text.toLowerCase();
  if (lower.includes('europe') || lower.includes('eu-only') || lower.includes('emea')) return 'Europe';
  if (lower.includes('north america') || lower.includes('us/ca') || lower.includes('usa')) return 'North America';
  if (lower.includes('apac') || lower.includes('asia')) return 'Asia-Pacific';
  return 'Global';
}

function titleCaseFromSlug(slug: string): string {
  return slug
    .replace(/legion-twitch-channel-points-unlock-/i, '')
    .replace(/-key-voucher$/i, '')
    .replace(/-giveaway$/i, '')
    .replace(/-key-drops?$/i, '')
    .split('-')
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function parseLenovoHtmlDrops(html: string, sourcePageUrl: string): RawDropItem[] {
  const items: RawDropItem[] = [];
  const seenUrls = new Set<string>();

  // 1. Parse embedded gleamConfigs for Legion Twitch/Steam Key Vouchers
  const gleamRegex = /embedUrl:\s*[`'"]([^`'"]+)[`'"]\s*,\s*thumbnailUrl:\s*[`'"]([^`'"]+)[`'"]/g;
  let m: RegExpExecArray | null;
  while ((m = gleamRegex.exec(html)) !== null) {
    const rawEmbed = m[1].replace(/\$\{hn\}/g, 'https://gleam.io');
    const thumb = m[2];
    const slug = rawEmbed.split('/').pop() || 'steam-key-drop';
    const gameTitle = titleCaseFromSlug(slug) || 'Legion Steam Key Voucher';
    const id = `lenovo-gleam-${slug}`;
    if (!seenUrls.has(rawEmbed)) {
      seenUrls.add(rawEmbed);
      items.push({
        id,
        gameTitle,
        headline: `${gameTitle} — Legion Key Voucher Drop`,
        summary: 'Redeem Lenovo Legion community Twitch channel points / Gamesplanet voucher for a Steam activation key.',
        threadUrl: sourcePageUrl,
        claimUrl: rawEmbed,
        platform: 'Steam',
        region: inferRegion(`${slug} ${thumb}`),
        status: 'Limited',
        publishedAt: new Date().toISOString(),
        imageUrl: thumb,
      });
    }
  }

  // 2. Parse direct Lenovo Legion Community post links on /game-key-drops or /giveaways
  const postLinkRegex = /href="(https:\/\/gaming\.lenovo\.com\/(?:game-key-drops|giveaways|events-[^"\/]+)\/post\/[^"]+|https:\/\/gaming\.lenovo\.com\/[^"]*(?:key-drop|giveaway)[^"]*)"/gi;
  while ((m = postLinkRegex.exec(html)) !== null) {
    const url = m[1];
    if (seenUrls.has(url) || url.includes('/login') || url.includes('/signup')) continue;
    seenUrls.add(url);

    const cleanSlug = (url.split('/').pop() || '').replace(/-[a-zA-Z0-9]{12,}$/, '');
    const gameTitle = titleCaseFromSlug(cleanSlug) || 'Lenovo Legion Community Drop';
    const isMystery = cleanSlug.toLowerCase().includes('mystery');
    items.push({
      id: `lenovo-post-${cleanSlug}`,
      gameTitle: isMystery ? 'Mystery Game Key Drop' : gameTitle,
      headline: isMystery ? 'Lenovo Legion Mystery Game Key Drop' : `${gameTitle} Community Giveaway`,
      summary: 'Official Lenovo Legion Gaming Community drop thread. Follow thread instructions to claim Steam voucher via Gamesplanet.',
      threadUrl: url,
      platform: 'Steam',
      region: inferRegion(url),
      status: 'Active',
      publishedAt: new Date().toISOString(),
    });
  }

  return items;
}

function parseRssItems(xml: string): Array<{ title: string; link: string; description: string; pubDate: string }> {
  const items: Array<{ title: string; link: string; description: string; pubDate: string }> = [];
  const itemRegex = /<item>([\s\S]*?)<\/item>/gi;
  let match: RegExpExecArray | null;
  while ((match = itemRegex.exec(xml)) !== null) {
    const block = match[1];
    const getTag = (tag: string) => {
      const tagMatch = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i').exec(block);
      return tagMatch ? decodeHtml(tagMatch[1]) : '';
    };
    const title = getTag('title');
    const link = getTag('link');
    const description = getTag('description');
    const pubDate = getTag('pubDate') || getTag('dc:date') || new Date().toISOString();
    if (title && link) {
      items.push({ title, link, description, pubDate });
    }
  }
  return items;
}

async function startServer() {
  const app = express();

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: Date.now() });
  });

  app.get('/api/sources/lenovo-drops', async (_req, res) => {
    const cached = getCached<RawDropItem[]>('lenovo-drops');
    if (cached) {
      return res.json({ source: 'lenovo-drops', cached: true, items: cached });
    }
    try {
      const [dropsHtml, giveawaysHtml] = await Promise.all([
        fetchText('https://gaming.lenovo.com/game-key-drops').catch(() => ''),
        fetchText('https://gaming.lenovo.com/giveaways').catch(() => ''),
      ]);

      const merged = [
        ...parseLenovoHtmlDrops(dropsHtml, 'https://gaming.lenovo.com/game-key-drops'),
        ...parseLenovoHtmlDrops(giveawaysHtml, 'https://gaming.lenovo.com/giveaways'),
      ];

      const deduped = Array.from(new Map(merged.map((item) => [item.threadUrl + item.gameTitle, item])).values());
      setCached('lenovo-drops', deduped);
      res.json({ source: 'lenovo-drops', cached: false, items: deduped });
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'Upstream fetch failed', items: [] });
    }
  });

  app.get('/api/sources/lenovo-rss', async (_req, res) => {
    const cached = getCached<unknown[]>('lenovo-rss');
    if (cached) {
      return res.json({ source: 'lenovo-rss', cached: true, items: cached });
    }
    try {
      const xml = await fetchText('https://gaming.lenovo.com/rss/feed');
      const items = parseRssItems(xml).slice(0, 25);
      setCached('lenovo-rss', items);
      res.json({ source: 'lenovo-rss', cached: false, items });
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'RSS fetch failed', items: [] });
    }
  });

  app.get('/api/sources/gamerpower', async (_req, res) => {
    const cached = getCached<unknown[]>('gamerpower');
    if (cached) {
      return res.json({ source: 'gamerpower', cached: true, items: cached });
    }
    try {
      const text = await fetchText('https://www.gamerpower.com/api/giveaways?platform=steam&sort-by=date');
      const raw = JSON.parse(text) as Array<Record<string, unknown>>;
      const compact = Array.isArray(raw)
        ? raw.slice(0, 20).map((g) => ({
            id: String(g.id ?? ''),
            title: String(g.title ?? ''),
            worth: String(g.worth ?? 'Free'),
            description: String(g.description ?? ''),
            instructions: String(g.instructions ?? ''),
            open_giveaway_url: String(g.open_giveaway_url ?? ''),
            published_date: String(g.published_date ?? ''),
            platforms: String(g.platforms ?? 'Steam'),
            status: String(g.status ?? 'Active'),
            thumbnail: String(g.thumbnail ?? ''),
          }))
        : [];
      setCached('gamerpower', compact);
      res.json({ source: 'gamerpower', cached: false, items: compact });
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'GamerPower fetch failed', items: [] });
    }
  });

  app.get('/api/sources/custom', async (req, res) => {
    const targetUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!targetUrl || !isPublicHttpUrl(targetUrl)) {
      return res.status(400).json({ error: 'Valid public http/https URL required', items: [] });
    }
    try {
      const raw = await fetchText(targetUrl);
      if (raw.trim().startsWith('{') || raw.trim().startsWith('[')) {
        const parsed = JSON.parse(raw);
        const list = Array.isArray(parsed) ? parsed : Array.isArray(parsed.items) ? parsed.items : [];
        return res.json({ source: 'custom-json', items: list.slice(0, 20) });
      }
      const rssItems = parseRssItems(raw).slice(0, 20);
      return res.json({ source: 'custom-rss', items: rssItems });
    } catch (err) {
      res.status(502).json({ error: err instanceof Error ? err.message : 'Custom feed fetch failed', items: [] });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Legion Drop Radar server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
