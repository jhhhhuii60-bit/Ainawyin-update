import React, { useEffect, useRef } from 'react';
import {
  ArrowUpRight,
  Gift,
  Heart,
  Info,
  Star,
  ThumbsDown,
  ThumbsUp,
  X,
} from 'lucide-react';
import type { ToolItem } from '../shared/types';
import { TOOL_CATEGORY_OPTIONS } from '../shared/logic';
import {
  FreeTierBadge,
  ToolLogo,
  getFreeTierVisual,
  resolvePrimaryFreeTier,
} from './FreeTierBadge';

interface ToolDetailModalProps {
  tool: ToolItem | null;
  liked: boolean;
  onClose: () => void;
  onToggleLike: (id: string) => void;
  onTrackVisit: (id: string) => void;
}

export const ToolDetailModal: React.FC<ToolDetailModalProps> = ({
  tool,
  liked,
  onClose,
  onToggleLike,
  onTrackVisit,
}) => {
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!tool) return;
    closeBtnRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [tool, onClose]);

  if (!tool) return null;

  const status = resolvePrimaryFreeTier(tool);
  const visual = getFreeTierVisual(status);
  const StatusIcon = visual.icon;
  const categoryLabel =
    TOOL_CATEGORY_OPTIONS.find((c) => c.id === tool.category)?.label || 'Công cụ AI';
  const pros = tool.pros ?? [];
  const cons = tool.cons ?? [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="tool-detail-title"
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl border border-white/15 bg-[#0b0b14] text-white shadow-2xl shadow-purple-950/50 sm:rounded-3xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-white/10 bg-[#0f0f1b] px-5 py-4 sm:px-6 sm:py-5">
          <div className="flex min-w-0 items-center gap-3.5">
            <ToolLogo
              tool={tool}
              sizeClass="h-14 w-14 rounded-2xl shadow-md"
              imgClass="h-9 w-9 object-contain"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-white/15 bg-white/[0.05] px-2.5 py-0.5 text-[11px] font-medium text-slate-300">
                  {categoryLabel}
                </span>
                {tool.featured && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-[11px] font-bold text-black">
                    <Star className="h-3 w-3 fill-black" />
                    <span>Nổi bật</span>
                  </span>
                )}
              </div>
              <h2
                id="tool-detail-title"
                className="mt-1.5 truncate text-xl font-extrabold tracking-tight text-white sm:text-2xl"
              >
                {tool.name}
              </h2>
              <p className="mt-0.5 truncate text-xs text-slate-400 sm:text-sm">
                Nhà phát triển:{' '}
                <span className="font-medium text-slate-200">{tool.provider || 'Chưa rõ'}</span>
                <span className="mx-1.5 text-slate-600">·</span>
                <span className="font-mono text-xs text-slate-400">{tool.domain}</span>
              </p>
            </div>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Đóng chi tiết công cụ"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/[0.04] text-slate-300 transition hover:bg-white/10 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5 sm:px-6 sm:py-6">
          {/* 4. Mô tả ngắn */}
          <section>
            <h3 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
              Giới thiệu ngắn
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-200 sm:text-[15px]">
              {tool.description || 'Công cụ AI hỗ trợ sáng tạo và làm việc trực tuyến.'}
            </p>
          </section>

          {/* 5. Trạng thái miễn phí */}
          <section className={`rounded-2xl border p-4 ${visual.panelClass}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <StatusIcon className={`h-4 w-4 shrink-0 ${visual.iconColor}`} />
                <h3 className="text-xs font-semibold tracking-wider text-white uppercase">
                  Trạng thái miễn phí
                </h3>
              </div>
              <FreeTierBadge status={status} size="md" />
            </div>

            <p className="mt-2.5 text-xs leading-relaxed text-slate-200">{visual.explanation}</p>

            {tool.freeTierNote && (
              <p className="mt-2.5 flex items-start gap-2 rounded-xl border border-white/10 bg-black/30 px-3 py-2 text-xs text-slate-200">
                <Gift className="mt-0.5 h-3.5 w-3.5 shrink-0 text-fuchsia-300" />
                <span>
                  <strong className="font-semibold text-white">Chi tiết gói miễn phí:</strong>{' '}
                  {tool.freeTierNote.replace(/^Gói miễn phí:\s*/i, '')}
                </span>
              </p>
            )}

            {tool.warningNote && (
              <p className="mt-2 flex items-start gap-2 rounded-xl border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
                <span>{tool.warningNote}</span>
              </p>
            )}
          </section>

          {/* 6 & 7. Danh sách Ưu điểm & Nhược điểm tách biệt */}
          <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Ưu điểm */}
            <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.06] p-4">
              <h3 className="flex items-center gap-2 text-sm font-bold text-emerald-300">
                <ThumbsUp className="h-4 w-4 shrink-0" />
                <span>Ưu điểm ({pros.length})</span>
              </h3>
              {pros.length > 0 ? (
                <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-100 sm:text-sm">
                  {pros.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span
                        aria-hidden="true"
                        className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-xs text-slate-400">
                  Chưa cập nhật danh sách ưu điểm cho công cụ này.
                </p>
              )}
            </div>

            {/* Nhược điểm */}
            <div className="rounded-2xl border border-rose-500/25 bg-rose-500/[0.06] p-4">
              <h3 className="flex items-center gap-2 text-sm font-bold text-rose-300">
                <ThumbsDown className="h-4 w-4 shrink-0" />
                <span>Nhược điểm ({cons.length})</span>
              </h3>
              {cons.length > 0 ? (
                <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-200 sm:text-sm">
                  {cons.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span
                        aria-hidden="true"
                        className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-400"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-3 text-xs text-slate-400">
                  Chưa cập nhật danh sách nhược điểm cho công cụ này.
                </p>
              )}
            </div>
          </section>

          {/* Tính năng nổi bật (nếu có) */}
          {tool.features && tool.features.length > 0 && (
            <section>
              <h3 className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
                Tính năng nổi bật
              </h3>
              <ul className="mt-2 flex flex-wrap gap-2">
                {tool.features.map((feat, idx) => (
                  <li
                    key={idx}
                    className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-1 text-xs text-slate-200"
                  >
                    {feat}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        {/* 8. Footer CTA */}
        <div className="flex flex-col-reverse gap-2.5 border-t border-white/10 bg-[#0f0f1b] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center justify-between gap-3 sm:justify-start">
            <button
              type="button"
              onClick={() => onToggleLike(tool.id)}
              aria-pressed={liked}
              className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition ${
                liked
                  ? 'border-rose-500/50 bg-rose-500/15 text-rose-300'
                  : 'border-white/15 bg-white/[0.04] text-slate-200 hover:bg-white/10'
              }`}
            >
              <Heart className={`h-4 w-4 ${liked ? 'fill-rose-400 text-rose-400' : ''}`} />
              <span>{liked ? 'Đã thích' : 'Yêu thích'}</span>
            </button>
            {tool.visits > 0 && (
              <span className="text-xs text-slate-400 tabular-nums whitespace-nowrap">
                {tool.visits} lượt truy cập
              </span>
            )}
          </div>

          <a
            href={tool.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => onTrackVisit(tool.id)}
            className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-fuchsia-500 to-purple-600 px-5 py-2.5 text-sm font-semibold whitespace-nowrap text-white shadow-lg shadow-fuchsia-500/20 transition hover:opacity-95 sm:w-auto"
          >
            <span>Truy cập trang web chính thức</span>
            <ArrowUpRight className="h-4 w-4 shrink-0" />
          </a>
        </div>
      </div>
    </div>
  );
};
