import React from 'react';
import {
  ArrowUpRight,
  ChevronDown,
  Eye,
  Gift,
  Heart,
  Info,
  Star,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import type { ToolItem } from '../shared/types';
import {
  FreeTierBadge,
  ToolLogo,
  getSecondaryBadgeStyle,
  resolvePrimaryFreeTier,
} from './FreeTierBadge';

interface ToolCardProps {
  tool: ToolItem;
  liked: boolean;
  onToggleLike: (id: string) => void;
  onTrackVisit: (id: string) => void;
  onSelectTool: (tool: ToolItem) => void;
}

export const ToolCard: React.FC<ToolCardProps> = ({
  tool,
  liked,
  onToggleLike,
  onTrackVisit,
  onSelectTool,
}) => {
  const primaryStatus = resolvePrimaryFreeTier(tool);
  const secondaryBadges = (tool.badges ?? []).filter((b) => b === 'Không cần đăng ký');

  return (
    <article className="relative flex h-full flex-col rounded-2xl border border-white/10 bg-[#0d0d16] p-5 transition hover:border-white/25 hover:bg-[#10101c]">
      {tool.featured && (
        <div className="mb-3">
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-[11px] font-bold text-black">
            <Star className="h-3 w-3 fill-black" />
            <span>Nổi bật</span>
          </span>
        </div>
      )}

      {/* Header Row */}
      <div className="flex items-start justify-between gap-3">
        <button
          type="button"
          onClick={() => onSelectTool(tool)}
          aria-label={`Xem chi tiết ${tool.name}`}
          className="group/title flex min-w-0 flex-1 items-center gap-3 text-left focus:outline-none"
        >
          <ToolLogo tool={tool} />
          <div className="min-w-0">
            <h3 className="truncate text-base font-bold text-white transition group-hover/title:text-fuchsia-300">
              {tool.name}
            </h3>
            <p className="truncate text-xs text-slate-400">{tool.provider}</p>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onToggleLike(tool.id)}
          aria-label={`Thích ${tool.name}`}
          aria-pressed={liked}
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition ${
            liked
              ? 'border-rose-500/50 bg-rose-500/15 text-rose-300'
              : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/20 hover:text-white'
          }`}
        >
          <Heart className={`h-3.5 w-3.5 ${liked ? 'fill-rose-400 text-rose-400' : ''}`} />
          <span>{liked ? 'Đã thích' : 'Thích'}</span>
        </button>
      </div>

      {/* Tier Badges */}
      <div className="mt-3.5 flex flex-wrap gap-1.5">
        <FreeTierBadge status={primaryStatus} />
        {secondaryBadges.map((b, idx) => (
          <span
            key={`${tool.id}-badge-${b}-${idx}`}
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${getSecondaryBadgeStyle(b)}`}
          >
            {b}
          </span>
        ))}
      </div>

      {/* Description */}
      <p className="mt-3 text-[13px] leading-relaxed text-slate-300">{tool.description}</p>

      {/* Free Tier Inset Box */}
      <div className="mt-3.5 space-y-2 rounded-xl border border-white/10 bg-black/35 p-3 text-xs">
        <p className="flex items-start gap-2 text-slate-200">
          <Gift className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
          <span>
            <strong className="font-semibold text-white">Gói miễn phí:</strong>{' '}
            {tool.freeTierNote.replace(/^Gói miễn phí:\s*/i, '')}
          </span>
        </p>
        {tool.warningNote && (
          <p className="flex items-start gap-2 text-slate-400">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
            <span>{tool.warningNote}</span>
          </p>
        )}
      </div>

      {/* Collapsible Pros & Cons */}
      {(tool.pros?.length || tool.cons?.length) ? (
        <div className="mt-3 space-y-2">
          {tool.pros && tool.pros.length > 0 && (
            <details open className="group rounded-xl border border-emerald-500/20 bg-emerald-500/[0.05] px-3 py-2 text-xs">
              <summary className="flex cursor-pointer list-none items-center justify-between font-semibold text-emerald-300">
                <span className="inline-flex items-center gap-1.5">
                  <ThumbsUp className="h-3.5 w-3.5" />
                  <span>Ưu điểm ({tool.pros.length})</span>
                </span>
                <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
              </summary>
              <ul className="mt-2 space-y-1 text-slate-200">
                {tool.pros.map((pro, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span className="text-emerald-400" aria-hidden="true">+</span>
                    <span>{pro}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}

          {tool.cons && tool.cons.length > 0 && (
            <details className="group rounded-xl border border-rose-500/20 bg-rose-500/[0.05] px-3 py-2 text-xs">
              <summary className="flex cursor-pointer list-none items-center justify-between font-semibold text-rose-300">
                <span className="inline-flex items-center gap-1.5">
                  <ThumbsDown className="h-3.5 w-3.5" />
                  <span>Nhược điểm ({tool.cons.length})</span>
                </span>
                <ChevronDown className="h-3.5 w-3.5 transition-transform group-open:rotate-180" />
              </summary>
              <ul className="mt-2 space-y-1 text-slate-300">
                {tool.cons.map((con, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <span className="text-rose-400" aria-hidden="true">−</span>
                    <span>{con}</span>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      ) : null}

      {/* Feature Tags */}
      {tool.features && tool.features.length > 0 && (
        <ul aria-label="Tính năng nổi bật" className="mt-3 flex flex-wrap gap-1.5">
          {tool.features.map((f, idx) => (
            <li
              key={`${tool.id}-feat-${f}-${idx}`}
              className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px] text-slate-300"
            >
              {f}
            </li>
          ))}
        </ul>
      )}

      {/* Footer Row */}
      <div className="mt-auto flex items-center justify-between gap-2 border-t border-white/10 pt-3.5 text-xs mt-4">
        <div className="min-w-0">
          <p className="truncate font-mono text-[11px] text-slate-400">{tool.domain}</p>
          {tool.visits > 0 && (
            <p className="text-[11px] text-slate-500 tabular-nums">{tool.visits} lượt truy cập</p>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <button
            type="button"
            onClick={() => onSelectTool(tool)}
            aria-label={`Chi tiết ${tool.name}`}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-white/15 bg-white/[0.04] px-2.5 py-1.5 font-medium text-slate-200 whitespace-nowrap transition hover:border-white/30 hover:bg-white/10 hover:text-white"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Chi tiết</span>
          </button>
          <a
            href={tool.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => onTrackVisit(tool.id)}
            aria-label={`Truy cập ${tool.name} (mở trong thẻ mới)`}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 font-medium text-white whitespace-nowrap transition hover:border-fuchsia-400/50 hover:bg-fuchsia-500/15"
          >
            <span>Truy cập</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>
    </article>
  );
};
