import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  KeyRound,
  LogOut,
  Plus,
  ShieldCheck,
  Trash2,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import type {
  AIModelItem,
  GalleryMediaItem,
  ToolCategoryId,
  ToolItem,
  ToolSuggestion,
} from '../shared/types';
import { apiFetch } from '../utils/api';
import type { AppRoute } from './Navbar';

interface AdminPageProps {
  onNavigate: (path: AppRoute) => void;
  onCatalogUpdated: () => Promise<void>;
}

interface AdminOverview {
  pendingMedia: GalleryMediaItem[];
  approvedMedia: GalleryMediaItem[];
  suggestions: ToolSuggestion[];
  tools: ToolItem[];
  models: AIModelItem[];
  usersCount: number;
}

export const AdminPage: React.FC<AdminPageProps> = ({ onNavigate, onCatalogUpdated }) => {
  const { isAdmin, adminLogin, adminLogout, refreshPendingCount } = useAuth();
  const [code, setCode] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [tab, setTab] = useState<'approval' | 'tools' | 'models' | 'suggestions'>('approval');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [loadingData, setLoadingData] = useState(false);

  // Add tool form
  const [toolName, setToolName] = useState('');
  const [toolProvider, setToolProvider] = useState('');
  const [toolUrl, setToolUrl] = useState('');
  const [toolCat, setToolCat] = useState<ToolCategoryId>('ai-tao-video');
  const [toolDesc, setToolDesc] = useState('');
  const [toolFreeNote, setToolFreeNote] = useState('Gói miễn phí: Có hạn mức');

  const loadOverview = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingData(true);
    try {
      const data = await apiFetch<AdminOverview>('/api/admin/overview');
      setOverview(data);
    } catch {
      // ignore
    } finally {
      setLoadingData(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoggingIn(true);
    try {
      await adminLogin(code);
      setCode('');
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Mã quản trị viên không đúng.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleApproveMedia = async (id: string) => {
    await apiFetch(`/api/admin/media/${id}/approve`, { method: 'POST' });
    await loadOverview();
    await refreshPendingCount();
  };

  const handleDeleteMedia = async (id: string) => {
    await apiFetch(`/api/admin/media/${id}`, { method: 'DELETE' });
    await loadOverview();
    await refreshPendingCount();
  };

  const handleAddTool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!toolName.trim() || !toolUrl.trim()) return;
    await apiFetch('/api/admin/tools', {
      method: 'POST',
      body: JSON.stringify({
        name: toolName,
        provider: toolProvider || 'Chưa rõ',
        url: toolUrl,
        category: toolCat,
        description: toolDesc,
        freeTierNote: toolFreeNote,
      }),
    });
    setToolName('');
    setToolProvider('');
    setToolUrl('');
    setToolDesc('');
    await loadOverview();
    await onCatalogUpdated();
  };

  const handleDeleteTool = async (id: string) => {
    await apiFetch(`/api/admin/tools/${id}`, { method: 'DELETE' });
    await loadOverview();
    await onCatalogUpdated();
  };

  const handleReviewSuggestion = async (id: string) => {
    await apiFetch(`/api/admin/suggestions/${id}/review`, { method: 'POST' });
    await loadOverview();
  };

  if (!isAdmin) {
    return (
      <main className="mx-auto max-w-lg px-4 py-12 sm:px-6">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/');
          }}
          className="inline-flex items-center gap-2 text-xs font-medium text-slate-300 hover:text-white"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Về AiNawyin</span>
        </a>

        <div className="mt-6 rounded-3xl border border-white/10 bg-[#0d0d16] p-6 sm:p-8 shadow-2xl">
          <div className="flex items-center gap-3.5">
            <img
              src="/images/nawyin-avatar.svg"
              alt="Ảnh đại diện của nawyin"
              className="h-12 w-12 rounded-full ring-2 ring-fuchsia-500/40"
            />
            <div>
              <p className="text-xs font-semibold tracking-wider text-purple-300 uppercase">
                Khu vực riêng
              </p>
              <h1 className="text-xl font-bold text-white">Quản lý AiNawyin</h1>
            </div>
          </div>

          <p className="mt-4 text-sm text-slate-300">
            Nhập mã quản trị viên để phê duyệt ảnh, video cộng đồng và quản lý danh mục công cụ, mô hình AI.
          </p>

          <form onSubmit={handleAdminSubmit} className="mt-5 space-y-4">
            <label className="block">
              <span className="text-xs font-medium text-slate-300">Mã quản trị viên</span>
              <div className="relative mt-1.5">
                <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="password"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="Nhập mã quản trị viên..."
                  className="w-full rounded-xl border border-white/10 bg-black/50 py-2.5 pl-10 pr-4 text-sm text-white placeholder-slate-500 outline-none focus:border-fuchsia-500/60"
                />
              </div>
            </label>

            {loginError && (
              <p className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-300">
                {loginError}
              </p>
            )}

            <button
              type="submit"
              disabled={loggingIn}
              className="w-full rounded-xl bg-gradient-to-r from-fuchsia-500 to-purple-600 py-2.5 text-sm font-semibold text-white shadow-lg shadow-fuchsia-500/20 transition hover:opacity-95 disabled:opacity-60"
            >
              {loggingIn ? 'Đang xác thực...' : 'Đăng nhập quản trị'}
            </button>
          </form>

          <p className="mt-5 text-xs text-slate-500">
            Chỉ chủ sở hữu nawyin (quản trị viên) mới được phê duyệt nội dung và chỉnh sửa dữ liệu.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-[1280px] px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <img
            src="/images/nawyin-avatar.svg"
            alt="Ảnh đại diện của nawyin"
            className="h-11 w-11 rounded-full ring-2 ring-emerald-500/50"
          />
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
              <ShieldCheck className="h-4 w-4" />
              <span>Đã xác thực quản trị viên (nawyin)</span>
            </div>
            <h1 className="text-2xl font-bold text-white">Bảng điều khiển quản trị AiNawyin</h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-white/10"
          >
            Xem trang chủ
          </button>
          <button
            type="button"
            onClick={() => void adminLogout()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-200 hover:bg-rose-500/20"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Đăng xuất quản trị</span>
          </button>
        </div>
      </div>

      {/* Summary Metrics */}
      {overview && (
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="rounded-2xl border border-amber-500/30 bg-amber-500/[0.06] p-4">
            <p className="text-xs text-amber-300">Ảnh/Video chờ duyệt</p>
            <p className="mt-1 text-2xl font-bold text-white tabular-nums">
              {overview.pendingMedia.length}
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#0d0d16] p-4">
            <p className="text-xs text-slate-400">Ảnh/Video đã duyệt</p>
            <p className="mt-1 text-2xl font-bold text-white tabular-nums">
              {overview.approvedMedia.length}
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#0d0d16] p-4">
            <p className="text-xs text-slate-400">Công cụ trong kho</p>
            <p className="mt-1 text-2xl font-bold text-white tabular-nums">
              {overview.tools.length}
            </p>
          </div>
          <div className="rounded-2xl border border-white/10 bg-[#0d0d16] p-4">
            <p className="text-xs text-slate-400">Tài khoản thành viên</p>
            <p className="mt-1 text-2xl font-bold text-white tabular-nums">
              {overview.usersCount}
            </p>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="mt-6 flex flex-wrap gap-2 border-b border-white/10 pb-3">
        <button
          type="button"
          onClick={() => setTab('approval')}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
            tab === 'approval'
              ? 'bg-white text-black'
              : 'border border-white/10 bg-white/[0.04] text-slate-300 hover:text-white'
          }`}
        >
          <span>Phê duyệt ảnh &amp; video</span>
          {overview && overview.pendingMedia.length > 0 && (
            <span className="rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-black tabular-nums">
              {overview.pendingMedia.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setTab('tools')}
          className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
            tab === 'tools'
              ? 'bg-white text-black'
              : 'border border-white/10 bg-white/[0.04] text-slate-300 hover:text-white'
          }`}
        >
          Quản lý công cụ ({overview?.tools.length ?? 0})
        </button>

        <button
          type="button"
          onClick={() => setTab('models')}
          className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
            tab === 'models'
              ? 'bg-white text-black'
              : 'border border-white/10 bg-white/[0.04] text-slate-300 hover:text-white'
          }`}
        >
          Mô hình AI ({overview?.models.length ?? 0})
        </button>

        <button
          type="button"
          onClick={() => setTab('suggestions')}
          className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
            tab === 'suggestions'
              ? 'bg-white text-black'
              : 'border border-white/10 bg-white/[0.04] text-slate-300 hover:text-white'
          }`}
        >
          Đề xuất công cụ ({overview?.suggestions.length ?? 0})
        </button>
      </div>

      {loadingData && !overview ? (
        <div className="mt-8 text-center text-sm text-slate-400">Đang tải dữ liệu quản trị...</div>
      ) : null}

      {/* TAB 1: MEDIA APPROVAL QUEUE */}
      {tab === 'approval' && overview && (
        <div className="mt-6 space-y-8">
          <section>
            <h2 className="text-lg font-bold text-white">
              Hàng đợi chờ phê duyệt ({overview.pendingMedia.length})
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Ảnh và video do thành viên gửi lên sẽ nằm tại đây cho đến khi bạn nhấn Duyệt đăng hoặc Từ chối.
            </p>

            {overview.pendingMedia.length === 0 ? (
              <div className="mt-4 rounded-2xl border border-white/10 bg-[#0b0b13] p-10 text-center text-sm text-slate-400">
                Hiện không có ảnh hoặc video nào đang chờ phê duyệt.
              </div>
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
                {overview.pendingMedia.map((item) => (
                  <article
                    key={item.id}
                    className="flex flex-col overflow-hidden rounded-2xl border border-amber-500/35 bg-[#0d0d16]"
                  >
                    <div className="bg-black">
                      {item.type === 'image' ? (
                        <img
                          src={item.url}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="aspect-[4/3] w-full object-cover"
                        />
                      ) : (
                        <video
                          src={item.url}
                          controls
                          playsInline
                          className="aspect-video w-full bg-black object-contain"
                        />
                      )}
                    </div>
                    <div className="flex flex-1 flex-col p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300">
                          {item.type === 'image' ? 'Ảnh chờ duyệt' : 'Video chờ duyệt'}
                        </span>
                        <span className="text-xs text-slate-400">bởi {item.uploadedBy}</span>
                      </div>
                      <h3 className="mt-2.5 text-base font-bold text-white">{item.title}</h3>
                      {item.description && (
                        <p className="mt-1 text-xs text-slate-300">{item.description}</p>
                      )}

                      <div className="mt-4 flex items-center gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => void handleApproveMedia(item.id)}
                          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-bold text-black transition hover:bg-emerald-400"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          <span>Duyệt đăng</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteMedia(item.id)}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-500/25"
                        >
                          <XCircle className="h-4 w-4" />
                          <span>Từ chối</span>
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section>
            <h2 className="text-lg font-bold text-white">
              Đã duyệt &amp; đang hiển thị ({overview.approvedMedia.length})
            </h2>
            {overview.approvedMedia.length === 0 ? (
              <p className="mt-2 text-xs text-slate-500">Chưa có nội dung nào được đăng.</p>
            ) : (
              <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {overview.approvedMedia.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0d0d16] p-3"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-white">{item.title}</p>
                      <p className="text-xs text-slate-400">
                        {item.type === 'image' ? 'Ảnh' : 'Video'} · {item.uploadedBy}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDeleteMedia(item.id)}
                      aria-label={`Xóa ${item.title}`}
                      className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-2 text-rose-300 hover:bg-rose-500/20"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: MANAGE TOOLS */}
      {tab === 'tools' && overview && (
        <div className="mt-6 space-y-6">
          <form
            onSubmit={handleAddTool}
            className="rounded-2xl border border-white/10 bg-[#0d0d16] p-5"
          >
            <h2 className="flex items-center gap-2 text-base font-bold text-white">
              <Plus className="h-4 w-4 text-fuchsia-400" />
              <span>Thêm công cụ AI mới</span>
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <input
                type="text"
                required
                value={toolName}
                onChange={(e) => setToolName(e.target.value)}
                placeholder="Tên công cụ *"
                className="rounded-xl border border-white/10 bg-black/50 px-3.5 py-2 text-sm text-white outline-none"
              />
              <input
                type="text"
                value={toolProvider}
                onChange={(e) => setToolProvider(e.target.value)}
                placeholder="Nhà phát triển"
                className="rounded-xl border border-white/10 bg-black/50 px-3.5 py-2 text-sm text-white outline-none"
              />
              <input
                type="url"
                required
                value={toolUrl}
                onChange={(e) => setToolUrl(e.target.value)}
                placeholder="URL trang web *"
                className="rounded-xl border border-white/10 bg-black/50 px-3.5 py-2 text-sm text-white outline-none"
              />
              <select
                value={toolCat}
                onChange={(e) => setToolCat(e.target.value as ToolCategoryId)}
                className="rounded-xl border border-white/10 bg-black/50 px-3.5 py-2 text-sm text-white outline-none"
              >
                <option value="ai-tao-video">AI tạo video</option>
                <option value="ai-tao-code">AI tạo code</option>
                <option value="ai-tao-hinh-anh">AI tạo hình ảnh</option>
                <option value="ai-tao-nhac">Tạo nhạc, công cụ AI</option>
              </select>
              <input
                type="text"
                value={toolFreeNote}
                onChange={(e) => setToolFreeNote(e.target.value)}
                placeholder="Thông tin gói miễn phí"
                className="rounded-xl border border-white/10 bg-black/50 px-3.5 py-2 text-sm text-white outline-none"
              />
              <input
                type="text"
                value={toolDesc}
                onChange={(e) => setToolDesc(e.target.value)}
                placeholder="Mô tả ngắn"
                className="rounded-xl border border-white/10 bg-black/50 px-3.5 py-2 text-sm text-white outline-none"
              />
            </div>
            <button
              type="submit"
              className="mt-4 rounded-xl bg-gradient-to-r from-fuchsia-500 to-purple-600 px-5 py-2 text-xs font-semibold text-white"
            >
              Thêm vào danh mục
            </button>
          </form>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {overview.tools.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0d0d16] p-3.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-white">{t.name}</p>
                  <p className="truncate text-xs text-slate-400">
                    {t.provider} · {t.domain}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDeleteTool(t.id)}
                  aria-label={`Xóa ${t.name}`}
                  className="shrink-0 rounded-lg border border-rose-500/30 bg-rose-500/10 p-2 text-rose-300 hover:bg-rose-500/20"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: MODELS */}
      {tab === 'models' && overview && (
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {overview.models.map((m) => (
            <div
              key={m.id}
              className="rounded-xl border border-white/10 bg-[#0d0d16] p-4 text-sm"
            >
              <p className="font-bold text-white">{m.name}</p>
              <p className="text-xs text-slate-400">
                {m.provider} · {m.category}
              </p>
              <p className="mt-2 text-xs text-slate-300">{m.description}</p>
            </div>
          ))}
        </div>
      )}

      {/* TAB 4: SUGGESTIONS */}
      {tab === 'suggestions' && overview && (
        <div className="mt-6 space-y-3">
          {overview.suggestions.length === 0 ? (
            <p className="text-sm text-slate-400">Chưa có đề xuất nào từ người dùng.</p>
          ) : (
            overview.suggestions.map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#0d0d16] p-4"
              >
                <div>
                  <p className="text-sm font-bold text-white">
                    {s.name}{' '}
                    <span className="ml-2 text-xs font-normal text-slate-400">({s.category})</span>
                  </p>
                  <a
                    href={s.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-sky-400 underline"
                  >
                    {s.url}
                  </a>
                  {s.note && <p className="mt-1 text-xs text-slate-300">{s.note}</p>}
                </div>
                {s.status === 'pending' ? (
                  <button
                    type="button"
                    onClick={() => void handleReviewSuggestion(s.id)}
                    className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300"
                  >
                    Đánh dấu đã xem
                  </button>
                ) : (
                  <span className="text-xs text-slate-500">Đã xem xét</span>
                )}
              </div>
            ))
          )}
        </div>
      )}
    </main>
  );
};
