import React from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import type { PlatformFilter, RegionFilter, SortMode } from '../types/giveaway';

interface FilterBarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  platform: PlatformFilter;
  onPlatformChange: (value: PlatformFilter) => void;
  region: RegionFilter;
  onRegionChange: (value: RegionFilter) => void;
  sortBy: SortMode;
  onSortChange: (value: SortMode) => void;
  showFilters: boolean;
  onToggleFilters: () => void;
  activeFilterCount: number;
}

const PLATFORMS: PlatformFilter[] = ['All', 'Steam', 'Lenovo / Gleam', 'PC'];
const REGIONS: RegionFilter[] = ['All', 'Global', 'Europe', 'North America', 'Asia-Pacific'];
const SORTS: Array<{ id: SortMode; label: string }> = [
  { id: 'newest', label: 'Newest' },
  { id: 'active', label: 'Active First' },
  { id: 'title', label: 'Game A–Z' },
];

export const FilterBar: React.FC<FilterBarProps> = ({
  searchQuery,
  onSearchChange,
  platform,
  onPlatformChange,
  region,
  onRegionChange,
  sortBy,
  onSortChange,
  showFilters,
  onToggleFilters,
  activeFilterCount,
}) => {
  return (
    <section className="space-y-3" aria-label="Search and filters">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search game or thread..."
            aria-label="Search giveaways"
            className="w-full min-h-[44px] pl-10 pr-10 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-rose-500/40"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleFilters}
          aria-expanded={showFilters}
          className={`min-h-[44px] px-3.5 rounded-xl border inline-flex items-center gap-2 text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
            showFilters || activeFilterCount > 0
              ? 'bg-slate-900 dark:bg-slate-100 border-slate-900 dark:border-slate-100 text-white dark:text-slate-900'
              : 'bg-white dark:bg-[#131822] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200'
          }`}
        >
          <SlidersHorizontal className="w-4 h-4 shrink-0" />
          <span>Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
        </button>
      </div>

      {showFilters && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#131822] p-4 space-y-4">
          <div className="space-y-2">
            <span className="block text-xs font-semibold text-slate-500 dark:text-slate-400">
              Platform
            </span>
            <div className="flex flex-wrap gap-1.5">
              {PLATFORMS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => onPlatformChange(p)}
                  className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    platform === p
                      ? 'bg-rose-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-semibold text-slate-500 dark:text-slate-400">
              Region
            </span>
            <div className="flex flex-wrap gap-1.5">
              {REGIONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => onRegionChange(r)}
                  className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    region === r
                      ? 'bg-rose-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-semibold text-slate-500 dark:text-slate-400">
              Sort Order
            </span>
            <div className="flex flex-wrap gap-1.5">
              {SORTS.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onSortChange(s.id)}
                  className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    sortBy === s.id
                      ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
