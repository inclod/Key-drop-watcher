import type { GiveawayItem, GiveawayPlatform, GiveawayRegion } from '../types/giveaway';

export interface PluginContext {
  signal: AbortSignal;
  lowBandwidth: boolean;
}

export interface GiveawaySourcePlugin {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly version: string;
  readonly author: string;
  readonly defaultEnabled: boolean;
  readonly supportedPlatforms: GiveawayPlatform[];
  readonly supportedRegions: GiveawayRegion[];
  fetchGiveaways(ctx: PluginContext): Promise<GiveawayItem[]>;
}

export interface PluginRunResult {
  pluginId: string;
  pluginName: string;
  items: GiveawayItem[];
  error?: string;
  durationMs: number;
}
