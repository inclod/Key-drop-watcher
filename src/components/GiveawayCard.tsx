import React, { useState } from 'react';
import { Bookmark, Check, ExternalLink, KeyRound } from 'lucide-react';
import type { GiveawayItem } from '../types/giveaway';

interface GiveawayCardProps {
  item: GiveawayItem;
  isSaved: boolean;
  isClaimed: boolean;
  showImages: boolean;
  onToggleSave: (id: string) => void;
  onToggleClaimed: (id: string) => void;
  onOpenLink: () => void;
}

function formatRelativeTime(isoDate: string): string {
  const ts = Date.parse(isoDate);
  if (Number.isNaN(ts)) return 'Recent';
  const diffMin = Math.max(1, Math.floor((Date.now() - ts) / 60_000));
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  return `${diffDay}d ago`;
}

export const GiveawayCard: React.FC<GiveawayCardProps> = ({
  item,
  isSaved,
  isClaimed,
  showImages,
  onToggleSave,
  onToggleClaimed,
  onOpenLink,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const shouldRenderImage = showImages && Boolean(item.imageUrl) && !imgFailed;

  return (
    <article
      className={`rounded-2xl border bg-white dark:bg-[#131822] p-4 flex flex-col justify-between gap-3.5 transition-colors ${
        isClaimed
          ? 'border-slate-200/80 dark:border-slate-800/70 opacity-75'
          : 'border-slate-200 dark:border-slate-800'
      }`}
    >
      <div className="space-y-2.5">
        {shouldRenderImage && (
          <div className="w-full h-32 rounded-xl overflow-hidden bg-slate-100 dark:bg-slate-800">
            <img
              src={item.imageUrl}
              alt={`${item.gameTitle} giveaway cover`}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          </div>
        )}

        {/* Quiet unboxed metadata line — zero pills */}
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-500 dark:text-slate-400">
          <span className="font-medium text-rose-700 dark:text-rose-400">{item.platform}</span>
          <span aria-hidden="true">·</span>
          <span>{item.region}</span>
          <span aria-hidden="true">·</span>
          <span>{item.status}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-nums">{formatRelativeTime(item.publishedAt)}</span>
        </div>

        <div>
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-50 leading-snug text-balance">
            {item.gameTitle}
          </h3>
          {item.headline !== item.gameTitle && (
            <p className="mt-0.5 text-xs font-medium text-slate-600 dark:text-slate-300 line-clamp-1">
              {item.headline}
            </p>
          )}
        </div>

        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-2">
          {item.summary}
        </p>

        <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
          <span>Source: {item.sourceName}</span>
          {item.worth && (
            <>
              <span aria-hidden="true">·</span>
              <span>{item.worth}</span>
            </>
          )}
        </div>
      </div>

      {/* Ergonomic touch actions (>= 44px height) */}
      <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <a
            href={item.threadUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onOpenLink}
            className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold active:scale-[0.98] transition-transform whitespace-nowrap shrink-0"
          >
            <span>Giveaway Thread</span>
            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
          </a>

          {item.claimUrl && item.claimUrl !== item.threadUrl && (
            <a
              href={item.claimUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={onOpenLink}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold active:scale-[0.98] transition-transform whitespace-nowrap shrink-0"
            >
              <KeyRound className="w-3.5 h-3.5 shrink-0" />
              <span>Claim Key</span>
            </a>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onToggleClaimed(item.id)}
            aria-label={isClaimed ? 'Mark unclaimed' : 'Mark key claimed'}
            aria-pressed={isClaimed}
            className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border transition-colors ${
              isClaimed
                ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                : 'border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Check className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => onToggleSave(item.id)}
            aria-label={isSaved ? 'Remove bookmark' : 'Save giveaway'}
            aria-pressed={isSaved}
            className={`min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border transition-colors ${
              isSaved
                ? 'bg-slate-900 dark:bg-slate-100 border-slate-900 dark:border-slate-100 text-white dark:text-slate-900'
                : 'border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            <Bookmark className="w-4 h-4" fill={isSaved ? 'currentColor' : 'none'} />
          </button>
        </div>
      </div>
    </article>
  );
};
