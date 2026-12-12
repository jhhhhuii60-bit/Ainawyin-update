import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  Bell,
  CheckCircle2,
  Cpu,
  KeyRound,
  Lock,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Unlock,
  Users,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import {
  saveSystemNoticesToFirestore,
  toggleUserDisabledInFirestore,
} from '../lib/firestoreService';
import type {
  AIModelItem,
  ActivityLogItem,
  AdminUserSummary,
  ApiHealthItem,
  GalleryMediaItem,
  GeneratedVideoItem,
  SystemNoticeConfig,
  ToolItem,
  ToolSuggestion,
} from '../shared/types';
import {
  DAILY_CHAT_LIMIT,
  DAILY_IMAGE_LIMIT,
  DAILY_VIDEO_LIMIT,
} from '../shared/logic';
import { apiFetch } from '../utils/api';
import { AdminToolsManager } from './AdminToolsManager';
import type { AppRoute } from './Navbar';
import { useToast } from './ToastContext';

interface AdminPageProps {
  onNavigate: (path: AppRoute) => void;
  onCatalogUpdated: () => Promise<void>;
  onNoticesUpdated?: () => Promise<void>;
}

interface AdminOverview {
  pendingMedia: GalleryMediaItem[];
  approvedMedia: GalleryMediaItem[];
  suggestions: ToolSuggestion[];
  tools: ToolItem[];
  models: AIModelItem[];
  usersCount: number;
  users?: AdminUserSummary[];
  apiHealth?: ApiHealthItem[];
  notices?: SystemNoticeConfig;
  activityLogs?: ActivityLogItem[];
  videos?: GeneratedVideoItem[];
}

type AdminTab =
  | 'approval'
  | 'users'
  | 'api'
  | 'notices'
  | 'tools'
  | 'models'
  | 'suggestions';

export const AdminPage: React.FC<AdminPageProps> = ({
  onNavigate,
  onCatalogUpdated,
  onNoticesUpdated,
}) => {
  const { isAdmin, firebaseUser, adminLogin, adminLogout, refreshPendingCount } = useAuth();
  const { notify } = useToast();

  const [code, setCode] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  const [tab, setTab] = useState<AdminTab>('approval');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [loadingData, setLoadingData] = useState(false);

  // Notices form
  const [noticeVersion, setNoticeVersion] = useState('2.0');
  const [noticeHeadline, setNoticeHeadline] = useState('');
  const [noticeAnnouncement, setNoticeAnnouncement] = useState('');
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [maintenanceMessage, setMaintenanceMessage] = useState('');
  const [savingNotice, setSavingNotice] = useState(false);

  const loadOverview = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingData(true);
    try {
      const data = await apiFetch<AdminOverview>('/api/admin/overview');
      setOverview(data);
      if (data.notices) {
        setNoticeVersion(data.notices.version || '2.0');
        setNoticeHeadline(data.notices.headline || '');
        setNoticeAnnouncement(data.notices.announcement || '');
        setMaintenanceMode(Boolean(data.notices.maintenanceMode));
        setMaintenanceMessage(data.notices.maintenanceMessage || '');
      }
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
      notify({
        kind: 'success',
        title: 'Đăng nhập quản trị thành công',
        message: 'Bạn đã mở khóa bảng điều khiển AINAWYIN 2.0.',
      });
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
    notify({ kind: 'success', title: 'Đã duyệt', message: 'Nội dung đã hiển thị công khai.' });
  };

  const handleDeleteMedia = async (id: string) => {
    await apiFetch(`/api/admin/media/${id}`, { method: 'DELETE' });
    await loadOverview();
    await refreshPendingCount();
    notify({ kind: 'warning', title: 'Đã xóa nội dung', message: 'Mục đã được gỡ khỏi hệ thống.' });
  };

  const handleToggleUserDisable = async (u: AdminUserSummary) => {
    try {
      const res = await apiFetch<{ id: string; disabled: boolean }>(
        `/api/admin/users/${encodeURIComponent(u.id)}/toggle-disable`,
        { method: 'POST' }
      );
      if (u.uid && firebaseUser?.emailVerified) {
        void toggleUserDisabledInFirestore(u.uid, res.disabled).catch(() => {});
      }
      await loadOverview();
      notify({
        kind: res.disabled ? 'warning' : 'success',
        title: res.disabled ? 'Đã khóa tài khoản' : 'Đã mở khóa tài khoản',
        message: `Tài khoản ${u.username} hiện ${res.disabled ? 'đã bị tạm khóa' : 'hoạt động bình thường'}.`,
      });
    } catch (err) {
      notify({
        kind: 'error',
        title: 'Không thể cập nhật trạng thái',
        message: err instanceof Error ? err.message : 'Lỗi máy chủ.',
      });
    }
  };

  const handleSaveNotices = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingNotice(true);
    try {
      const payload = {
        version: noticeVersion.trim() || '2.0',
        headline: noticeHeadline.trim(),
        announcement: noticeAnnouncement.trim(),
        maintenanceMode,
        maintenanceMessage: maintenanceMessage.trim(),
      };
      await apiFetch('/api/admin/notices', {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      if (firebaseUser?.emailVerified) {
        void saveSystemNoticesToFirestore(payload).catch(() => {});
      }
      await loadOverview();
      if (onNoticesUpdated) await onNoticesUpdated();
      notify({
        kind: 'success',
        title: 'Đã lưu thông báo hệ thống',
        message: maintenanceMode
          ? 'Chế độ bảo trì đã được bật trên toàn trang.'
          : 'Thông báo cập nhật đã được áp dụng.',
      });
    } catch (err) {
      notify({
        kind: 'error',
        title: 'Lưu thông báo thất bại',
        message: err instanceof Error ? err.message : 'Vui lòng thử lại.',
      });
    } finally {
      setSavingNotice(false);
    }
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
                AINAWYIN 2.0 · RBAC
              </p>
              <h1 className="text-xl font-bold text-white">Quản lý AiNawyin</h1>
            </div>
          </div>

          <p className="mt-4 text-sm text-slate-300">
            Nhập mã quản trị viên hoặc đăng nhập bằng tài khoản quản trị Firebase để truy cập khu vực điều khiển. Mọi thao tác quản trị được xác minh lại tại máy chủ.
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
            Người dùng thông thường không thể tự nâng quyền quản trị; backend kiểm tra token &amp; quyền admin trước mọi thay đổi.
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
              <span>Đã xác thực quản trị viên · AINAWYIN 2.0</span>
            </div>
            <h1 className="text-2xl font-bold text-white">Bảng điều khiển quản trị AiNawyin</h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadOverview()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-white/10"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Làm mới</span>
          </button>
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
            <p className="text-xs text-slate-400">Video AI đã tạo</p>
            <p className="mt-1 text-2xl font-bold text-white tabular-nums">
              {overview.videos?.length ?? 0}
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
          className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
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
          onClick={() => setTab('users')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
            tab === 'users'
              ? 'bg-white text-black'
              : 'border border-white/10 bg-white/[0.04] text-slate-300 hover:text-white'
          }`}
        >
          <Users className="h-3.5 w-3.5" />
          <span>Người dùng ({overview?.users?.length ?? overview?.usersCount ?? 0})</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('api')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
            tab === 'api'
              ? 'bg-white text-black'
              : 'border border-white/10 bg-white/[0.04] text-slate-300 hover:text-white'
          }`}
        >
          <Cpu className="h-3.5 w-3.5" />
          <span>Trạng thái API</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('notices')}
          className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
            tab === 'notices'
              ? 'bg-white text-black'
              : 'border border-white/10 bg-white/[0.04] text-slate-300 hover:text-white'
          }`}
        >
          <Bell className="h-3.5 w-3.5" />
          <span>Thông báo &amp; Nhật ký</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('tools')}
          className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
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
          className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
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
          className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition ${
            tab === 'suggestions'
              ? 'bg-white text-black'
              : 'border border-white/10 bg-white/[0.04] text-slate-300 hover:text-white'
          }`}
        >
          Đề xuất ({overview?.suggestions.length ?? 0})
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

      {/* TAB: USERS & QUOTA */}
      {tab === 'users' && overview && (
        <div className="mt-6 space-y-4">
          <div className="rounded-2xl border border-purple-500/25 bg-purple-500/[0.06] p-4 text-xs text-slate-300">
            <strong className="text-purple-200">Bảo mật RBAC &amp; Firebase Custom Claims:</strong>{' '}
            Mọi lệnh khóa/mở khóa người dùng đều được xác minh quyền quản trị tại backend. Trên gói Firebase Starter Tier, quyền quản trị sử dụng tài khoản admin đã xác thực, collection <code className="text-cyan-300">admins/&#123;uid&#125;</code> và phiên máy chủ bảo mật; khi nâng cấp Firebase Billing &amp; IAM, backend hỗ trợ cấp trực tiếp Custom Claims <code className="text-cyan-300">admin: true</code>.
          </div>

          <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0d0d16]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 bg-black/40 text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-semibold">Người dùng</th>
                  <th className="px-4 py-3 font-semibold">Xác thực</th>
                  <th className="px-4 py-3 font-semibold">Hôm nay (Chat / Ảnh / Video)</th>
                  <th className="px-4 py-3 font-semibold">Tổng tạo</th>
                  <th className="px-4 py-3 font-semibold">Trạng thái</th>
                  <th className="px-4 py-3 text-right font-semibold">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {(overview.users || []).length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                      Chưa có tài khoản thành viên nào.
                    </td>
                  </tr>
                ) : (
                  (overview.users || []).map((u) => (
                    <tr key={u.id} className="hover:bg-white/[0.02]">
                      <td className="px-4 py-3">
                        <p className="font-bold text-white">
                          {u.username}{' '}
                          {u.role === 'admin' && (
                            <span className="ml-1 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] text-emerald-300">
                              ADMIN
                            </span>
                          )}
                        </p>
                        <p className="text-[11px] text-slate-400">{u.email}</p>
                      </td>
                      <td className="px-4 py-3 text-slate-300">
                        {u.authProvider === 'firebase' ? 'Firebase Auth' : 'Tài khoản v1'}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-slate-200">
                        Chat {u.chatUsedToday}/{DAILY_CHAT_LIMIT} · Ảnh {u.imageUsedToday}/{DAILY_IMAGE_LIMIT} · Video {u.videoUsedToday}/{DAILY_VIDEO_LIMIT}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-slate-300">
                        {u.totalImages} ảnh · {u.totalVideos} video
                      </td>
                      <td className="px-4 py-3">
                        {u.disabled ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 px-2 py-0.5 text-[11px] font-semibold text-rose-300">
                            <Lock className="h-3 w-3" /> Đã khóa
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                            Hoạt động
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => void handleToggleUserDisable(u)}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                            u.disabled
                              ? 'border-emerald-500/35 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                              : 'border-rose-500/35 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25'
                          }`}
                        >
                          {u.disabled ? (
                            <>
                              <Unlock className="h-3 w-3" />
                              <span>Mở khóa</span>
                            </>
                          ) : (
                            <>
                              <Lock className="h-3 w-3" />
                              <span>Khóa</span>
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: API STATUS */}
      {tab === 'api' && overview && (
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {(overview.apiHealth || []).map((api) => (
            <div
              key={api.id}
              className="rounded-2xl border border-white/10 bg-[#0d0d16] p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-bold text-white">{api.name}</p>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                    api.status === 'ok'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : api.status === 'limited'
                        ? 'bg-amber-500/20 text-amber-300'
                        : api.status === 'auth_failed'
                          ? 'bg-rose-500/20 text-rose-300'
                          : 'bg-white/10 text-slate-400'
                  }`}
                >
                  {api.status === 'ok'
                    ? 'Sẵn sàng'
                    : api.status === 'limited'
                      ? 'Giới hạn'
                      : api.status === 'auth_failed'
                        ? 'Lỗi khóa'
                        : 'Chưa cấu hình'}
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-300">{api.detail}</p>
            </div>
          ))}
        </div>
      )}

      {/* TAB: NOTICES & ACTIVITY LOGS */}
      {tab === 'notices' && overview && (
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleSaveNotices}
            className="space-y-4 rounded-2xl border border-white/10 bg-[#0d0d16] p-5 lg:col-span-5"
          >
            <h2 className="flex items-center gap-2 text-base font-bold text-white">
              <Bell className="h-4 w-4 text-fuchsia-400" />
              <span>Thông báo cập nhật &amp; Chế độ bảo trì</span>
            </h2>

            <label className="block">
              <span className="text-xs text-slate-300">Phiên bản hiển thị</span>
              <input
                type="text"
                value={noticeVersion}
                onChange={(e) => setNoticeVersion(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-xs text-white outline-none"
              />
            </label>

            <label className="block">
              <span className="text-xs text-slate-300">Tiêu đề thông báo</span>
              <input
                type="text"
                value={noticeHeadline}
                onChange={(e) => setNoticeHeadline(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-xs text-white outline-none"
              />
            </label>

            <label className="block">
              <span className="text-xs text-slate-300">Nội dung thông báo</span>
              <textarea
                rows={3}
                value={noticeAnnouncement}
                onChange={(e) => setNoticeAnnouncement(e.target.value)}
                className="mt-1 w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-xs text-white outline-none"
              />
            </label>

            <label className="flex items-center gap-2.5 rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 text-xs text-amber-200">
              <input
                type="checkbox"
                checked={maintenanceMode}
                onChange={(e) => setMaintenanceMode(e.target.checked)}
                className="h-4 w-4 accent-amber-400"
              />
              <span>Bật biểu ngữ bảo trì toàn hệ thống</span>
            </label>

            {maintenanceMode && (
              <label className="block">
                <span className="text-xs text-slate-300">Thông điệp bảo trì</span>
                <input
                  type="text"
                  value={maintenanceMessage}
                  onChange={(e) => setMaintenanceMessage(e.target.value)}
                  placeholder="Hệ thống đang nâng cấp định kỳ..."
                  className="mt-1 w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-xs text-white outline-none"
                />
              </label>
            )}

            <button
              type="submit"
              disabled={savingNotice}
              className="w-full rounded-xl bg-gradient-to-r from-fuchsia-500 to-purple-600 py-2.5 text-xs font-semibold text-white disabled:opacity-60"
            >
              {savingNotice ? 'Đang lưu...' : 'Lưu thông báo hệ thống'}
            </button>
          </form>

          <div className="rounded-2xl border border-white/10 bg-[#0d0d16] p-5 lg:col-span-7">
            <h2 className="flex items-center gap-2 text-base font-bold text-white">
              <Activity className="h-4 w-4 text-cyan-400" />
              <span>Nhật ký hoạt động hệ thống gần đây</span>
            </h2>
            <div className="mt-4 max-h-[380px] space-y-2 overflow-y-auto pr-1">
              {(overview.activityLogs || []).length === 0 ? (
                <p className="text-xs text-slate-400">Chưa có nhật ký hoạt động nào.</p>
              ) : (
                (overview.activityLogs || []).map((log) => (
                  <div
                    key={log.id}
                    className="flex items-start justify-between gap-3 rounded-xl border border-white/10 bg-black/35 px-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-white">
                        [{log.action.toUpperCase()}] {log.username}
                      </p>
                      <p className="mt-0.5 truncate text-slate-300">{log.detail}</p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        log.status === 'success'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-rose-500/15 text-rose-300'
                      }`}
                    >
                      {log.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB: MANAGE TOOLS */}
      {tab === 'tools' && overview && (
        <AdminToolsManager
          tools={overview.tools}
          onChanged={async () => {
            await loadOverview();
            await onCatalogUpdated();
          }}
        />
      )}

      {/* TAB: MODELS */}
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

      {/* TAB: SUGGESTIONS */}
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
