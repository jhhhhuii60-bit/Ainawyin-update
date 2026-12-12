import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  Bell,
  Code2,
  Film,
  Heart,
  Image as ImageIcon,
  Music,
  Search,
  Send,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import { CATEGORY_SECTIONS, TIPS_LIST } from '../shared/catalogData';
import {
  countToolsByCategory,
  filterAndSortTools,
  getToolFreeTierStatus,
} from '../shared/logic';
import type { ToolFilterKey, ToolItem, ToolSortKey } from '../shared/types';
import { apiFetch } from '../utils/api';
import type { AppRoute } from './Navbar';
import { ToolCard } from './ToolCard';
import { ToolDetailModal } from './ToolDetailModal';

interface HomePageProps {
  tools: ToolItem[];
  likedIds: string[];
  onToggleLike: (id: string) => void;
  onTrackVisit: (id: string) => void;
  onNavigate: (path: AppRoute, hash?: string) => void;
}

const SECTION_ICONS = {
  'ai-tao-video': { icon: Film, box: 'bg-gradient-to-br from-orange-500 to-rose-500', text: 'text-rose-400' },
  'ai-tao-code': { icon: Code2, box: 'bg-gradient-to-br from-emerald-400 to-teal-500', text: 'text-emerald-400' },
  'ai-tao-hinh-anh': { icon: ImageIcon, box: 'bg-gradient-to-br from-purple-500 to-fuchsia-500', text: 'text-purple-400' },
  'ai-tao-nhac': { icon: Music, box: 'bg-gradient-to-br from-lime-400 to-yellow-500', text: 'text-lime-400' },
} as const;

export const HomePage: React.FC<HomePageProps> = ({
  tools,
  likedIds,
  onToggleLike,
  onTrackVisit,
  onNavigate,
}) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<ToolFilterKey>('all');
  const [sort, setSort] = useState<ToolSortKey>('recommended');
  const [selectedToolId, setSelectedToolId] = useState<string | null>(null);

  const [sugName, setSugName] = useState('');
  const [sugCategory, setSugCategory] = useState('AI tạo video');
  const [sugUrl, setSugUrl] = useState('');
  const [sugNote, setSugNote] = useState('');
  const [sugStatus, setSugStatus] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const [submittingSug, setSubmittingSug] = useState(false);

  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA' &&
        document.activeElement?.tagName !== 'SELECT'
      ) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const likedSet = useMemo(() => new Set(likedIds), [likedIds]);
  const categoryCounts = useMemo(() => countToolsByCategory(tools), [tools]);
  const selectedTool = useMemo(
    () => (selectedToolId ? tools.find((t) => t.id === selectedToolId) ?? null : null),
    [tools, selectedToolId]
  );

  const filterCounts = useMemo(() => {
    return {
      all: tools.length,
      free: tools.filter((t) => getToolFreeTierStatus(t) === 'Miễn phí hoàn toàn').length,
      openSource: tools.filter((t) => getToolFreeTierStatus(t) === 'Mã nguồn mở').length,
      noSignup: tools.filter((t) => t.badges.includes('Không cần đăng ký')).length,
      liked: tools.filter((t) => likedSet.has(t.id)).length,
    };
  }, [tools, likedSet]);

  const filteredTools = useMemo(
    () =>
      filterAndSortTools(tools, {
        search,
        filter,
        sort,
        likedIds: likedSet,
      }),
    [tools, search, filter, sort, likedSet]
  );

  const handleSuggestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSugStatus(null);
    if (!sugName.trim() || !sugUrl.trim()) {
      setSugStatus({ type: 'err', msg: 'Vui lòng nhập tên công cụ và đường dẫn trang.' });
      return;
    }
    setSubmittingSug(true);
    try {
      await apiFetch('/api/suggestions', {
        method: 'POST',
        body: JSON.stringify({
          name: sugName,
          category: sugCategory,
          url: sugUrl,
          note: sugNote,
        }),
      });
      setSugName('');
      setSugUrl('');
      setSugNote('');
      setSugStatus({
        type: 'ok',
        msg: 'Cảm ơn bạn! Đề xuất đã được gửi tới nawyin để xem xét.',
      });
    } catch (err) {
      setSugStatus({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Không thể gửi đề xuất.',
      });
    } finally {
      setSubmittingSug(false);
    }
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <main id="top" className="relative">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-white/10 pb-14 pt-12 sm:pt-16">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(168,85,247,0.22),transparent_55%),radial-gradient(ellipse_at_top_right,rgba(6,182,212,0.14),transparent_50%)]"
        />

        <div className="relative mx-auto max-w-[1280px] px-4 sm:px-6">
          <div className="mx-auto max-w-3xl text-center">
            <a
              href="#chu-so-huu"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('chu-so-huu');
              }}
              className="inline-flex flex-wrap items-center justify-center gap-x-2 gap-y-1 rounded-2xl border border-white/15 bg-white/[0.04] px-3 py-1.5 text-xs text-slate-300 transition hover:border-white/25 sm:rounded-full sm:py-1 sm:pl-1.5 sm:pr-4"
            >
              <img
                src="/images/nawyin-avatar.svg"
                alt=""
                className="h-5 w-5 rounded-full object-cover sm:h-6 sm:w-6"
              />
              <span>
                Tuyển chọn bởi <strong className="font-semibold text-white">nawyin</strong>
              </span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="font-bold text-fuchsia-300">AINAWYIN 2.0</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span>Cập nhật tháng 12/2026</span>
            </a>

            <h1 className="mt-6 text-balance text-3xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-[54px] lg:leading-[1.12]">
              Tổng hợp các trang{' '}
              <span className="bg-gradient-to-r from-purple-400 via-fuchsia-400 to-cyan-300 bg-clip-text text-transparent">
                AI miễn phí
              </span>{' '}
              tốt nhất hiện nay
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-slate-300 sm:text-lg">
              {tools.length} công cụ AI tạo video, tạo code, tạo hình ảnh và tạo nhạc có gói miễn phí
              — ghi rõ hạn mức, ưu/nhược điểm và những lưu ý quan trọng bằng tiếng Việt.
            </p>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <a
                href="#danh-sach"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection('danh-sach');
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-semibold text-black shadow-lg transition hover:bg-slate-100"
              >
                <span>Khám phá ngay</span>
                <ArrowDown className="h-4 w-4" />
              </a>
              <a
                href="#de-xuat"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection('de-xuat');
                }}
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                <span>Đề xuất công cụ</span>
                <ArrowRight className="h-4 w-4" />
              </a>
            </div>

            <p className="mt-4 text-xs text-slate-400">
              Dùng thử công cụ tích hợp:{' '}
              <a
                href="/tao-video-ai"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/tao-video-ai');
                }}
                className="font-medium text-fuchsia-300 underline decoration-fuchsia-400/40 underline-offset-4 hover:text-fuchsia-200"
              >
                Tạo video AI
              </a>
              <span className="mx-2 text-slate-600">·</span>
              <a
                href="/models"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/models');
                }}
                className="font-medium text-slate-200 underline decoration-white/30 underline-offset-4 hover:text-white"
              >
                Mở danh mục mô hình AI →
              </a>
            </p>
          </div>

          {/* 4 Category Preview Cards */}
          <div className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {CATEGORY_SECTIONS.map((sec) => {
              const meta = SECTION_ICONS[sec.id];
              const IconComp = meta.icon;
              return (
                <a
                  key={sec.id}
                  href={`#${sec.id}`}
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToSection(sec.id);
                  }}
                  className="group relative flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0c0c15]/90 p-5 transition hover:border-white/25 hover:bg-[#10101c]"
                >
                  <div>
                    <div className="flex items-start justify-between">
                      <span
                        className={`flex h-10 w-10 items-center justify-center rounded-xl text-white shadow-md ${meta.box}`}
                      >
                        <IconComp className="h-5 w-5" />
                      </span>
                      <span
                        aria-hidden="true"
                        className="text-2xl font-bold text-white/10 tabular-nums"
                      >
                        {sec.number}
                      </span>
                    </div>

                    <p className="mt-4 text-base font-bold text-white">{sec.heroTitle}</p>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                      {sec.heroSummary}
                    </p>
                  </div>

                  <p className={`mt-4 inline-flex items-center gap-1 text-xs font-semibold ${meta.text} tabular-nums`}>
                    <span>{categoryCounts[sec.id]} công cụ</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </p>
                </a>
              );
            })}
          </div>
        </div>
      </section>

      {/* Tools Catalog */}
      <div id="danh-sach" className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6">
        {/* Search, Sort & Filter Toolbar */}
        <div className="rounded-2xl border border-white/10 bg-[#0b0b13]/90 p-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center">
            <label className="relative flex-1">
              <span className="sr-only">Tìm công cụ AI</span>
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                ref={searchRef}
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm theo tên hoặc tính năng (ví dụ: logo, ảnh thành video, VS Code)..."
                aria-label="Tìm công cụ AI /"
                className="w-full rounded-xl border border-white/10 bg-black/40 py-2.5 pl-10 pr-10 text-sm text-white placeholder-slate-500 outline-none transition focus:border-fuchsia-500/60"
              />
              <kbd className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 rounded border border-white/15 bg-white/5 px-1.5 py-0.5 font-mono text-[11px] text-slate-400">
                /
              </kbd>
            </label>

            <div className="flex items-center gap-2.5 shrink-0">
              <span className="text-xs text-slate-400">Sắp xếp</span>
              <select
                aria-label="Sắp xếp"
                value={sort}
                onChange={(e) => setSort(e.target.value as ToolSortKey)}
                className="rounded-xl border border-white/10 bg-black/50 px-3 py-2.5 text-sm text-white outline-none focus:border-fuchsia-500/60"
              >
                <option value="recommended">Đề xuất</option>
                <option value="popular">Phổ biến nhất</option>
                <option value="alpha">Tên A → Z</option>
              </select>
            </div>
          </div>

          <div role="group" aria-label="Bộ lọc" className="mt-3 flex flex-wrap gap-2">
            {(
              [
                { key: 'all', label: 'Tất cả', count: filterCounts.all },
                { key: 'free', label: 'Miễn phí hoàn toàn', count: filterCounts.free },
                { key: 'open-source', label: 'Mã nguồn mở', count: filterCounts.openSource },
                { key: 'no-signup', label: 'Không cần đăng ký', count: filterCounts.noSignup },
                { key: 'liked', label: 'Đã thích', count: filterCounts.liked, icon: Heart },
              ] as const
            ).map((btn) => {
              const active = filter === btn.key;
              const Icon = 'icon' in btn ? btn.icon : null;
              return (
                <button
                  key={btn.key}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setFilter(btn.key)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition tabular-nums ${
                    active
                      ? 'border-white bg-white text-black'
                      : 'border-white/10 bg-white/[0.03] text-slate-300 hover:border-white/25 hover:text-white'
                  }`}
                >
                  {Icon && <Icon className={`h-3.5 w-3.5 ${active ? 'text-rose-600' : 'text-rose-400'}`} />}
                  <span>{btn.label}</span>
                  <span className={active ? 'text-black/70' : 'text-slate-500'}>{btn.count}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* 4 Tool Sections */}
        <div className="mt-10 space-y-16">
          {CATEGORY_SECTIONS.map((sec) => {
            const sectionTools = filteredTools.filter((t) => t.category === sec.id);
            const meta = SECTION_ICONS[sec.id];
            const IconComp = meta.icon;

            // Hide empty sections only if user actively filtered/searched and none match
            if (sectionTools.length === 0 && (search.trim() !== '' || filter !== 'all')) {
              return null;
            }

            return (
              <section key={sec.id} id={sec.id} className="scroll-mt-20">
                {/* Section Header */}
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <span
                      className={`mt-1 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white shadow-md ${meta.box}`}
                    >
                      <IconComp className="h-5 w-5" />
                    </span>
                    <div>
                      <p className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
                        {sec.partLabel}
                      </p>
                      <h2 className="mt-0.5 text-2xl font-bold text-white sm:text-3xl">
                        {sec.title}
                      </h2>
                      <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-300">
                        {sec.sectionSummary}
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-3 py-1 text-xs font-semibold text-rose-300 tabular-nums">
                    <span className="h-1.5 w-1.5 rounded-full bg-rose-400" />
                    {sectionTools.length} công cụ
                  </span>
                </div>

                {/* Pros / Cons Overview */}
                {sec.pros && sec.cons && (
                  <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.04] p-5">
                      <p className="flex items-center gap-2 text-sm font-bold text-emerald-300">
                        <ThumbsUp className="h-4 w-4" />
                        <span>{sec.prosTitle}</span>
                      </p>
                      <ul className="mt-3 space-y-2 text-sm text-slate-200">
                        {sec.pros.map((item, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <span className="text-emerald-400" aria-hidden="true">•</span>
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="rounded-2xl border border-rose-500/25 bg-rose-500/[0.04] p-5">
                      <p className="flex items-center gap-2 text-sm font-bold text-rose-300">
                        <ThumbsDown className="h-4 w-4" />
                        <span>{sec.consTitle}</span>
                      </p>
                      <ul className="mt-3 space-y-2 text-sm text-slate-300">
                        {sec.cons.map((item, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <span className="text-rose-400" aria-hidden="true">•</span>
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}

                {/* Update Notice */}
                <div className="mt-4 flex items-start gap-3 rounded-xl border border-amber-500/25 bg-amber-500/[0.06] px-4 py-3 text-sm text-slate-200">
                  <Bell className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                  <p>
                    <strong className="font-semibold text-amber-300">Cập nhật mới:</strong>{' '}
                    {sec.updateNotice}
                  </p>
                </div>

                {/* Cards Grid */}
                <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                  {sectionTools.map((tool) => (
                    <ToolCard
                      key={tool.id}
                      tool={tool}
                      liked={likedSet.has(tool.id)}
                      onToggleLike={onToggleLike}
                      onTrackVisit={onTrackVisit}
                      onSelectTool={(item) => setSelectedToolId(item.id)}
                    />
                  ))}
                </div>
              </section>
            );
          })}

          {filteredTools.length === 0 && (
            <div className="rounded-2xl border border-white/10 bg-[#0c0c15] p-12 text-center">
              <p className="text-base font-semibold text-white">
                Không tìm thấy công cụ phù hợp
              </p>
              <p className="mt-1 text-sm text-slate-400">
                Thử xóa từ khóa tìm kiếm hoặc chuyển về bộ lọc Tất cả.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setFilter('all');
                }}
                className="mt-4 rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-white hover:bg-white/10"
              >
                Đặt lại bộ lọc
              </button>
            </div>
          )}
        </div>

        {/* Section: Mẹo hay */}
        <section id="meo-hay" className="mt-20 scroll-mt-20">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wider text-purple-300 uppercase">Mẹo hay</p>
            <h2 className="mt-1 text-2xl font-bold text-white sm:text-3xl">
              Dùng AI miễn phí sao cho hiệu quả?
            </h2>
            <p className="mt-2 text-sm text-slate-300">
              Vài kinh nghiệm nhỏ giúp bạn tận dụng tối đa các gói miễn phí mà vẫn an toàn.
            </p>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {TIPS_LIST.map((tip) => (
              <article
                key={tip.number}
                className="rounded-2xl border border-white/10 bg-[#0d0d16] p-5"
              >
                <span aria-hidden="true" className="font-mono text-2xl font-bold text-white/15">
                  {tip.number}
                </span>
                <h3 className="mt-3 text-base font-bold text-white">{tip.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">{tip.description}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Section: Chủ sở hữu */}
        <section id="chu-so-huu" className="mt-20 scroll-mt-20">
          <div className="flex flex-col gap-8 rounded-3xl border border-white/10 bg-gradient-to-br from-[#120e1e] via-[#0d0d16] to-[#0a131b] p-6 sm:p-10 md:flex-row md:items-center">
            <div className="flex flex-col items-center shrink-0">
              <div className="h-32 w-32 overflow-hidden rounded-full ring-2 ring-fuchsia-500/50 shadow-lg shadow-fuchsia-500/20">
                <img
                  src="/images/nawyin-avatar.svg"
                  alt="Ảnh đại diện của nawyin"
                  className="h-full w-full object-cover"
                />
              </div>
              <span className="mt-3 rounded-full border border-fuchsia-500/30 bg-fuchsia-500/15 px-3 py-0.5 text-xs font-semibold text-fuchsia-200">
                Chủ sở hữu
              </span>
            </div>

            <div className="flex-1">
              <p className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
                Chủ sở hữu trang web
              </p>
              <h2 className="mt-1 text-3xl font-extrabold text-white">nawyin</h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                Xin chào, mình là nawyin — người lập ra và trực tiếp tuyển chọn nội dung cho
                AiNawyin. Mình tổng hợp những trang AI thật sự dùng được mà không tốn tiền, ghi rõ
                hạn mức miễn phí và các lưu ý quan trọng để bạn khỏi mất thời gian thử từng trang.
              </p>
              <p className="mt-2 text-sm leading-relaxed text-slate-300">
                Danh sách được cập nhật thủ công mỗi khi các dịch vụ thay đổi chính sách. Nếu bạn
                biết trang AI miễn phí nào hay, đừng ngại gửi đề xuất cho mình nhé!
              </p>

              <dl className="mt-6 grid grid-cols-1 gap-4 border-y border-white/10 py-4 sm:grid-cols-3">
                <div>
                  <dt className="text-xs text-slate-400">Công cụ được tuyển chọn</dt>
                  <dd className="mt-1 text-2xl font-bold text-white tabular-nums">{tools.length}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-400">Danh mục: video, code, ảnh, nhạc</dt>
                  <dd className="mt-1 text-2xl font-bold text-white tabular-nums">4</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-400">Cập nhật gần nhất</dt>
                  <dd className="mt-1 text-2xl font-bold text-white tabular-nums">12/2026</dd>
                </div>
              </dl>

              <div className="mt-6 flex flex-wrap gap-3">
                <a
                  href="#de-xuat"
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToSection('de-xuat');
                  }}
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-slate-100"
                >
                  <span>Gửi đề xuất cho nawyin</span>
                </a>
                <a
                  href="#danh-sach"
                  onClick={(e) => {
                    e.preventDefault();
                    scrollToSection('danh-sach');
                  }}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-white/10"
                >
                  <span>Xem danh sách AI</span>
                </a>
              </div>
            </div>
          </div>
        </section>

        {/* Section: Đề xuất trang AI miễn phí */}
        <section id="de-xuat" className="mt-20 scroll-mt-20">
          <div className="grid grid-cols-1 gap-8 rounded-3xl border border-white/10 bg-[#0c0c15] p-6 sm:p-10 lg:grid-cols-2">
            <div>
              <p className="text-xs font-semibold tracking-wider text-cyan-300 uppercase">Góp ý</p>
              <h2 className="mt-1 text-2xl font-bold text-white sm:text-3xl">
                Đề xuất trang AI miễn phí
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                Bạn biết một công cụ AI miễn phí hay mà danh sách chưa có? Gửi cho nawyin — mỗi đề
                xuất đều được xem xét trước khi thêm vào trang.
              </p>
              <ul className="mt-5 space-y-2.5 text-sm text-slate-300">
                <li className="flex items-start gap-2.5">
                  <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-cyan-400 shrink-0" />
                  <span>Ưu tiên công cụ có gói miễn phí lâu dài, không chỉ dùng thử vài ngày</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-cyan-400 shrink-0" />
                  <span>Ghi rõ hạn mức miễn phí nếu bạn biết</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-cyan-400 shrink-0" />
                  <span>Không cần đăng ký hay để lại thông tin cá nhân</span>
                </li>
              </ul>
            </div>

            <form onSubmit={handleSuggestSubmit} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className="text-xs font-medium text-slate-300">Tên công cụ *</span>
                  <input
                    type="text"
                    value={sugName}
                    onChange={(e) => setSugName(e.target.value)}
                    placeholder="Ví dụ: Vidu"
                    className="mt-1.5 w-full rounded-xl border border-white/10 bg-black/40 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-fuchsia-500/60"
                  />
                </label>

                <label className="block">
                  <span className="text-xs font-medium text-slate-300">Danh mục</span>
                  <select
                    value={sugCategory}
                    onChange={(e) => setSugCategory(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-white/10 bg-black/40 px-3.5 py-2.5 text-sm text-white outline-none focus:border-fuchsia-500/60"
                  >
                    <option value="AI tạo video">AI tạo video</option>
                    <option value="AI tạo code">AI tạo code</option>
                    <option value="AI tạo hình ảnh">AI tạo hình ảnh</option>
                    <option value="Khác">Khác</option>
                  </select>
                </label>
              </div>

              <label className="block">
                <span className="text-xs font-medium text-slate-300">Đường dẫn trang *</span>
                <input
                  type="url"
                  value={sugUrl}
                  onChange={(e) => setSugUrl(e.target.value)}
                  placeholder="https://…"
                  className="mt-1.5 w-full rounded-xl border border-white/10 bg-black/40 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-fuchsia-500/60"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-300">
                  Ghi chú (không bắt buộc)
                </span>
                <textarea
                  rows={3}
                  value={sugNote}
                  onChange={(e) => setSugNote(e.target.value)}
                  placeholder="Gói miễn phí gồm những gì, vì sao bạn thấy hay…"
                  className="mt-1.5 w-full rounded-xl border border-white/10 bg-black/40 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-fuchsia-500/60"
                />
              </label>

              {sugStatus && (
                <p
                  className={`rounded-xl border px-3.5 py-2 text-xs ${
                    sugStatus.type === 'ok'
                      ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                      : 'border-rose-500/35 bg-rose-500/10 text-rose-300'
                  }`}
                >
                  {sugStatus.msg}
                </p>
              )}

              <button
                type="submit"
                disabled={submittingSug}
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-fuchsia-500 to-purple-600 px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-fuchsia-500/20 transition hover:opacity-95 disabled:opacity-60"
              >
                <Send className="h-4 w-4" />
                <span>{submittingSug ? 'Đang gửi...' : 'Gửi đề xuất'}</span>
              </button>
            </form>
          </div>
        </section>
      </div>

      {/* Footer */}
      <footer className="mt-16 border-t border-white/10 bg-[#05050a] py-12">
        <div className="mx-auto max-w-[1280px] px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-8 md:flex-row">
            <div className="max-w-md">
              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/', 'top');
                }}
                className="inline-flex items-center gap-2.5 text-base font-bold text-white"
              >
                <img
                  src="/images/nawyin-avatar.svg"
                  alt=""
                  className="h-8 w-8 rounded-full ring-1 ring-fuchsia-500/50"
                />
                <span>AiNawyin</span>
              </a>
              <p className="mt-3 text-xs leading-relaxed text-slate-400">
                Kho AI miễn phí — video, code, hình ảnh, nhạc và mô hình AI. Tuyển chọn và cập nhật
                thủ công, ưu tiên những công cụ dùng tốt cho người Việt.
              </p>
              <div className="mt-4 inline-flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2">
                <img
                  src="/images/nawyin-avatar.svg"
                  alt="Ảnh đại diện của nawyin"
                  className="h-7 w-7 rounded-full"
                />
                <div className="text-xs">
                  <p className="text-slate-400">Chủ sở hữu trang web</p>
                  <p className="font-semibold text-white">nawyin</p>
                </div>
              </div>
            </div>

            <nav aria-label="Liên kết AiNawyin">
              <p className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
                Liên kết
              </p>
              <ul className="mt-3 grid grid-cols-2 gap-x-8 gap-y-2 text-xs text-slate-300">
                <li>
                  <a
                    href="/#ai-tao-video"
                    onClick={(e) => {
                      e.preventDefault();
                      scrollToSection('ai-tao-video');
                    }}
                    className="hover:text-white"
                  >
                    AI tạo video
                  </a>
                </li>
                <li>
                  <a
                    href="/#ai-tao-code"
                    onClick={(e) => {
                      e.preventDefault();
                      scrollToSection('ai-tao-code');
                    }}
                    className="hover:text-white"
                  >
                    AI tạo code
                  </a>
                </li>
                <li>
                  <a
                    href="/#ai-tao-hinh-anh"
                    onClick={(e) => {
                      e.preventDefault();
                      scrollToSection('ai-tao-hinh-anh');
                    }}
                    className="hover:text-white"
                  >
                    AI tạo hình ảnh
                  </a>
                </li>
                <li>
                  <a
                    href="/chat-ai"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate('/chat-ai');
                    }}
                    className="text-fuchsia-300 hover:text-fuchsia-200"
                  >
                    Chat AI
                  </a>
                </li>
                <li>
                  <a
                    href="/tao-video-ai"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate('/tao-video-ai');
                    }}
                    className="text-purple-300 hover:text-purple-200"
                  >
                    Tạo video AI
                  </a>
                </li>
                <li>
                  <a
                    href="/models"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate('/models');
                    }}
                    className="hover:text-white"
                  >
                    Mô hình AI
                  </a>
                </li>
                <li>
                  <a
                    href="/#meo-hay"
                    onClick={(e) => {
                      e.preventDefault();
                      scrollToSection('meo-hay');
                    }}
                    className="hover:text-white"
                  >
                    Mẹo hay
                  </a>
                </li>
                <li>
                  <a
                    href="/#chu-so-huu"
                    onClick={(e) => {
                      e.preventDefault();
                      scrollToSection('chu-so-huu');
                    }}
                    className="hover:text-white"
                  >
                    Chủ sở hữu
                  </a>
                </li>
                <li>
                  <a
                    href="/#de-xuat"
                    onClick={(e) => {
                      e.preventDefault();
                      scrollToSection('de-xuat');
                    }}
                    className="hover:text-white"
                  >
                    Đề xuất công cụ
                  </a>
                </li>
                <li>
                  <a
                    href="/admin"
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate('/admin');
                    }}
                    className="hover:text-white"
                  >
                    Quản lý danh mục
                  </a>
                </li>
              </ul>
            </nav>
          </div>

          <div className="mt-10 border-t border-white/10 pt-6 text-xs text-slate-500">
            <p className="leading-relaxed">
              Thông tin hạn mức được tổng hợp từ trang chính thức của từng dịch vụ và các bài đánh
              giá uy tín, cập nhật lần cuối tháng 12/2026. Chính sách miễn phí có thể thay đổi bất
              cứ lúc nào — vui lòng kiểm tra lại trên trang gốc trước khi sử dụng. Tên và biểu
              tượng thuộc về chủ sở hữu tương ứng; AiNawyin không liên kết với các công ty được
              liệt kê.
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-slate-400">
              <p>© 2026 AiNawyin. Chủ sở hữu: nawyin.</p>
              <a
                href="#top"
                onClick={(e) => {
                  e.preventDefault();
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="hover:text-white"
              >
                Lên đầu trang ↑
              </a>
            </div>
          </div>
        </div>
      </footer>

      <ToolDetailModal
        tool={selectedTool}
        liked={selectedTool ? likedSet.has(selectedTool.id) : false}
        onClose={() => setSelectedToolId(null)}
        onToggleLike={onToggleLike}
        onTrackVisit={onTrackVisit}
      />
    </main>
  );
};
