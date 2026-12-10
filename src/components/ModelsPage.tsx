import React, { useMemo, useState } from 'react';
import { ArrowLeft, ArrowUpRight, Search, Sparkles } from 'lucide-react';
import { filterModels } from '../shared/logic';
import type { AIModelItem, ModelCategory } from '../shared/types';
import type { AppRoute } from './Navbar';

interface ModelsPageProps {
  models: AIModelItem[];
  onNavigate: (path: AppRoute) => void;
}

const CATEGORIES: Array<'Tất cả' | ModelCategory> = [
  'Tất cả',
  'Ngôn ngữ & trò chuyện',
  'Lập trình',
  'Tạo hình ảnh',
  'Tạo video',
  'Đa phương thức',
];

export const ModelsPage: React.FC<ModelsPageProps> = ({ models, onNavigate }) => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'Tất cả' | ModelCategory>('Tất cả');

  const filtered = useMemo(() => filterModels(models, search, category), [models, search, category]);

  return (
    <main className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6">
      <div className="mb-6 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => onNavigate('/')}
          className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/10"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Quay lại AiNawyin</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('/admin')}
          className="rounded-xl border border-white/15 bg-white/[0.04] px-3.5 py-2 text-xs font-medium text-slate-300 hover:bg-white/10"
        >
          Quản lý danh mục
        </button>
      </div>

      <div className="max-w-3xl">
        <div className="inline-flex items-center gap-2 rounded-full border border-purple-500/30 bg-purple-500/10 px-3 py-1 text-xs font-semibold text-purple-300">
          <Sparkles className="h-3.5 w-3.5" />
          <span>Danh mục mô hình AI</span>
        </div>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
          Mô hình AI miễn phí
        </h1>
        <p className="mt-3 text-base text-slate-300">
          Khám phá mô hình ngôn ngữ, lập trình, hình ảnh và video — xem thông tin gói miễn phí rồi mở trực tiếp trang sử dụng.
        </p>
        <p className="mt-1.5 text-xs text-slate-400">
          Hạn mức thay đổi theo khu vực và tài khoản. Hãy kiểm tra điều khoản của nhà cung cấp trước khi sử dụng.
        </p>
      </div>

      <div className="mt-8 space-y-4">
        <label className="relative block">
          <span className="sr-only">Tìm mô hình AI</span>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Tìm mô hình hoặc nhà phát triển..."
            aria-label="Tìm mô hình AI"
            className="w-full rounded-xl border border-white/10 bg-[#0d0d16] py-3 pl-10 pr-4 text-sm text-white placeholder-slate-500 outline-none focus:border-purple-500/60"
          />
        </label>

        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => {
            const active = category === cat;
            return (
              <button
                key={cat}
                type="button"
                aria-pressed={active}
                onClick={() => setCategory(cat)}
                className={`rounded-full border px-4 py-1.5 text-xs font-medium transition ${
                  active
                    ? 'border-white bg-white text-black'
                    : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/25 hover:text-white'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>
      </div>

      <p className="mt-6 text-xs text-slate-400 tabular-nums">
        Hiển thị <strong className="text-white">{filtered.length}</strong> / {models.length} mô hình
      </p>

      <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((m) => (
          <article
            key={m.id}
            className="flex flex-col rounded-2xl border border-white/10 bg-[#0d0d16] p-5 transition hover:border-white/20"
          >
            {m.featured && (
              <div className="mb-3">
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-400 px-2.5 py-0.5 text-[11px] font-bold text-black">
                  <Sparkles className="h-3 w-3" />
                  <span>Nổi bật</span>
                </span>
              </div>
            )}

            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-white">{m.name}</h2>
                <p className="text-xs text-slate-400">{m.provider}</p>
              </div>
              <span className="rounded-full border border-purple-500/30 bg-purple-500/10 px-2.5 py-0.5 text-[11px] font-medium text-purple-300">
                {m.category}
              </span>
            </div>

            <p className="mt-3 text-sm leading-relaxed text-slate-300">{m.description}</p>

            <div className="mt-4 space-y-1.5 rounded-xl border border-white/10 bg-black/35 p-3 text-xs text-slate-300">
              <p>{m.freeInfo}</p>
              {m.note && <p className="text-slate-400">{m.note}</p>}
            </div>

            <ul aria-label="Tính năng" className="mt-3 flex flex-wrap gap-1.5">
              {m.features.map((f) => (
                <li
                  key={f}
                  className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px] text-slate-300"
                >
                  {f}
                </li>
              ))}
            </ul>

            <div className="mt-auto flex items-center justify-between border-t border-white/10 pt-3.5 text-xs mt-4">
              <span className="text-slate-400">{m.accessLabel}</span>
              <a
                href={m.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`Mở ${m.name} (thẻ mới)`}
                className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 font-medium text-white transition hover:border-purple-400/50 hover:bg-purple-500/15"
              >
                <span>Mở mô hình</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </div>
          </article>
        ))}
      </div>

      <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-slate-400">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/');
          }}
          className="hover:text-white"
        >
          ← Về AiNawyin
        </a>
        <p>© 2026 AiNawyin · Chủ sở hữu: nawyin</p>
      </div>
    </main>
  );
};
