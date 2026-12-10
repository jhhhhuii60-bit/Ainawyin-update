import React, { useCallback, useEffect, useState } from 'react';
import {
  Clock,
  Download,
  Image as ImageIcon,
  MessageCircle,
  Send,
  Upload,
  Video,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import type { GalleryMediaItem } from '../shared/types';
import { apiFetch } from '../utils/api';
import type { AppRoute } from './Navbar';

interface GalleryPageProps {
  type: 'image' | 'video';
  onNavigate: (path: AppRoute) => void;
}

export const GalleryPage: React.FC<GalleryPageProps> = ({ type, onNavigate }) => {
  const { user, isAdmin, refreshPendingCount } = useAuth();
  const [items, setItems] = useState<GalleryMediaItem[]>([]);
  const [myItems, setMyItems] = useState<GalleryMediaItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [showUpload, setShowUpload] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadNotice, setUploadNotice] = useState<{ type: 'ok' | 'err'; msg: string } | null>(
    null
  );

  const [commentInputs, setCommentInputs] = useState<Record<string, string>>({});
  const [commentingId, setCommentingId] = useState<string | null>(null);

  const loadGallery = useCallback(async () => {
    setLoading(true);
    try {
      const data = await apiFetch<{ items: GalleryMediaItem[] }>(`/api/gallery?type=${type}`);
      setItems(data.items);
      if (user) {
        const mine = await apiFetch<{ items: GalleryMediaItem[] }>(
          `/api/gallery/mine?type=${type}`
        );
        setMyItems(mine.items.filter((m) => m.status === 'pending'));
      } else {
        setMyItems([]);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [type, user]);

  useEffect(() => {
    void loadGallery();
  }, [loadGallery]);

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadNotice(null);

    if (!title.trim()) {
      setUploadNotice({
        type: 'err',
        msg: `Vui lòng nhập tên cho ${type === 'image' ? 'bức ảnh' : 'video'}.`,
      });
      return;
    }
    if (!file && !externalUrl.trim()) {
      setUploadNotice({
        type: 'err',
        msg: `Vui lòng chọn tệp ${type === 'image' ? 'ảnh' : 'video'} hoặc dán đường dẫn URL.`,
      });
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('type', type);
      formData.append('title', title.trim());
      formData.append('description', description.trim());
      if (file) {
        formData.append('file', file);
      } else {
        formData.append('externalUrl', externalUrl.trim());
      }

      const res = await apiFetch<{ item: GalleryMediaItem; message: string }>(
        '/api/gallery/upload',
        {
          method: 'POST',
          body: formData,
        }
      );

      setTitle('');
      setDescription('');
      setExternalUrl('');
      setFile(null);
      setUploadNotice({ type: 'ok', msg: res.message });
      await loadGallery();
      await refreshPendingCount();
    } catch (err) {
      setUploadNotice({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Tải lên thất bại.',
      });
    } finally {
      setUploading(false);
    }
  };

  const handleCommentSubmit = async (e: React.FormEvent, itemId: string) => {
    e.preventDefault();
    const text = (commentInputs[itemId] || '').trim();
    if (!text) return;
    setCommentingId(itemId);
    try {
      await apiFetch(`/api/gallery/${itemId}/comments`, {
        method: 'POST',
        body: JSON.stringify({ text }),
      });
      setCommentInputs((prev) => ({ ...prev, [itemId]: '' }));
      await loadGallery();
    } catch {
      // ignore
    } finally {
      setCommentingId(null);
    }
  };

  const handleDownload = async (item: GalleryMediaItem) => {
    try {
      const res = await fetch(item.url);
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = item.fileName || `${item.title}.${type === 'video' ? 'mp4' : 'png'}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objUrl);
    } catch {
      const a = document.createElement('a');
      a.href = item.url;
      a.download = item.fileName || item.title;
      a.click();
    }
  };

  const isImage = type === 'image';

  return (
    <main className="mx-auto max-w-[1280px] px-4 py-10 sm:px-6">
      {/* Header */}
      <div className="max-w-3xl">
        <div className="inline-flex items-center gap-2 text-xs font-bold tracking-wider text-cyan-400 uppercase">
          {isImage ? <ImageIcon className="h-4 w-4" /> : <Video className="h-4 w-4" />}
          <span>{isImage ? 'THƯ VIỆN ẢNH' : 'THƯ VIỆN VIDEO'}</span>
        </div>

        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
          {isImage ? 'Ảnh Nawyin & cộng đồng' : 'Video xem trực tiếp'}
        </h1>
        <p className="mt-3 text-base text-slate-300">
          {isImage
            ? 'Xem và tải về những bức ảnh được quản trị viên tuyển chọn. Bạn cũng có thể gửi ảnh để được duyệt.'
            : 'Xem video ngay trên web, tải về và bình luận bên dưới mỗi video. Gửi video của bạn để quản trị viên duyệt.'}
        </p>
      </div>

      {/* Submission Banner */}
      <div className="mt-8 rounded-2xl border border-white/10 bg-[#0d0d16] p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <p className="text-sm text-slate-200">
            {user || isAdmin
              ? `Gửi ${isImage ? 'ảnh' : 'video'} lên thư viện — ${
                  isAdmin
                    ? 'tài khoản quản trị viên sẽ đăng trực tiếp.'
                    : 'sau khi gửi sẽ chuyển tới quản trị viên phê duyệt trước khi hiển thị công khai.'
                }`
              : `Muốn gửi ${isImage ? 'ảnh' : 'video'} cho thư viện? Đăng nhập để gửi — quản trị viên sẽ duyệt trước khi đăng.`}
          </p>
          {user || isAdmin ? (
            <button
              type="button"
              onClick={() => {
                setShowUpload((v) => !v);
                setUploadNotice(null);
              }}
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-gradient-to-r from-fuchsia-500 to-purple-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-fuchsia-500/20 transition hover:opacity-95"
            >
              <Upload className="h-4 w-4" />
              <span>{showUpload ? 'Đóng biểu mẫu' : isImage ? 'Gửi ảnh lên' : 'Gửi video lên'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onNavigate('/dang-nhap')}
              className="inline-flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-r from-fuchsia-500 to-purple-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-fuchsia-500/20 transition hover:opacity-95"
            >
              Đăng nhập để gửi
            </button>
          )}
        </div>

        {/* Upload Form */}
        {(user || isAdmin) && showUpload && (
          <form onSubmit={handleUploadSubmit} className="mt-5 space-y-4 border-t border-white/10 pt-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-xs font-medium text-slate-300">
                  Tên {isImage ? 'bức ảnh' : 'video'} *
                </span>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={isImage ? 'Ví dụ: Hoàng hôn Cyberpunk' : 'Ví dụ: Demo AI Video Veo 3.1'}
                  className="mt-1.5 w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-fuchsia-500/60"
                />
              </label>

              <label className="block">
                <span className="text-xs font-medium text-slate-300">
                  Chọn tệp {isImage ? 'ảnh' : 'video (không giới hạn dung lượng)'}
                </span>
                <input
                  type="file"
                  accept={isImage ? 'image/*' : 'video/*'}
                  onChange={(e) => setFile(e.target.files?.[0] || null)}
                  className="mt-1.5 block w-full rounded-xl border border-white/10 bg-black/50 px-3 py-2 text-xs text-slate-300 file:mr-3 file:rounded-lg file:border-0 file:bg-fuchsia-500/20 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-fuchsia-200"
                />
              </label>
            </div>

            <label className="block">
              <span className="text-xs font-medium text-slate-300">
                Hoặc dán đường dẫn {isImage ? 'ảnh' : 'video'} (URL)
              </span>
              <input
                type="url"
                value={externalUrl}
                onChange={(e) => setExternalUrl(e.target.value)}
                placeholder="https://..."
                className="mt-1.5 w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-fuchsia-500/60"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-300">Mô tả ngắn (không bắt buộc)</span>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Prompt đã dùng hoặc ghi chú..."
                className="mt-1.5 w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-fuchsia-500/60"
              />
            </label>

            {uploadNotice && (
              <p
                className={`rounded-xl border px-4 py-2.5 text-xs ${
                  uploadNotice.type === 'ok'
                    ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                    : 'border-rose-500/35 bg-rose-500/10 text-rose-300'
                }`}
              >
                {uploadNotice.msg}
              </p>
            )}

            <button
              type="submit"
              disabled={uploading}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-slate-100 disabled:opacity-60"
            >
              <Upload className="h-4 w-4" />
              <span>{uploading ? 'Đang gửi...' : isAdmin ? 'Đăng ngay' : 'Gửi chờ phê duyệt'}</span>
            </button>
          </form>
        )}
      </div>

      {/* User's Own Pending Items */}
      {myItems.length > 0 && (
        <div className="mt-6 rounded-2xl border border-amber-500/30 bg-amber-500/[0.06] p-5">
          <p className="flex items-center gap-2 text-sm font-semibold text-amber-300">
            <Clock className="h-4 w-4" />
            <span>Bài gửi của bạn đang chờ quản trị viên phê duyệt ({myItems.length})</span>
          </p>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {myItems.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/40 p-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold text-white">{m.title}</p>
                  <p className="text-slate-400">Trạng thái: Chờ duyệt bởi quản trị viên</p>
                </div>
                <span className="shrink-0 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-medium text-amber-300">
                  Chờ duyệt
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Approved Gallery Grid */}
      <div className="mt-6">
        {loading ? (
          <div className="rounded-2xl border border-white/10 bg-[#0b0b13] p-12 text-center text-sm text-slate-400">
            Đang tải thư viện...
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-[#0b0b13] p-16 text-center text-sm text-slate-400">
            {isImage ? 'Chưa có ảnh nào được đăng.' : 'Chưa có video nào được đăng.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {items.map((item) => (
              <article
                key={item.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0d0d16]"
              >
                <div className="relative bg-black">
                  {isImage ? (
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
                      preload="metadata"
                      className="aspect-video w-full bg-black object-contain"
                    />
                  )}
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="truncate text-base font-bold text-white">{item.title}</h2>
                      <p className="text-xs text-slate-400">Đăng bởi {item.uploadedBy}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDownload(item)}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-cyan-500/35 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/20"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Tải về</span>
                    </button>
                  </div>

                  {item.description && (
                    <p className="mt-2 text-xs leading-relaxed text-slate-300">
                      {item.description}
                    </p>
                  )}

                  {/* Comments under videos */}
                  {!isImage && (
                    <div className="mt-4 border-t border-white/10 pt-3">
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                        <MessageCircle className="h-3.5 w-3.5 text-cyan-400" />
                        <span>Bình luận ({item.comments.length})</span>
                      </p>

                      {item.comments.length > 0 && (
                        <ul className="mt-2 max-h-36 space-y-2 overflow-y-auto pr-1 text-xs">
                          {item.comments.map((c) => (
                            <li
                              key={c.id}
                              className="rounded-lg border border-white/5 bg-black/35 px-2.5 py-2"
                            >
                              <span className="font-semibold text-white">{c.author}: </span>
                              <span className="text-slate-300">{c.text}</span>
                            </li>
                          ))}
                        </ul>
                      )}

                      {user || isAdmin ? (
                        <form
                          onSubmit={(e) => void handleCommentSubmit(e, item.id)}
                          className="mt-2.5 flex items-center gap-2"
                        >
                          <input
                            type="text"
                            value={commentInputs[item.id] || ''}
                            onChange={(e) =>
                              setCommentInputs((prev) => ({ ...prev, [item.id]: e.target.value }))
                            }
                            placeholder="Viết bình luận..."
                            className="flex-1 rounded-lg border border-white/10 bg-black/40 px-3 py-1.5 text-xs text-white placeholder-slate-500 outline-none focus:border-cyan-500/50"
                          />
                          <button
                            type="submit"
                            disabled={commentingId === item.id}
                            aria-label="Gửi bình luận"
                            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-cyan-500/20 text-cyan-200 hover:bg-cyan-500/30"
                          >
                            <Send className="h-3.5 w-3.5" />
                          </button>
                        </form>
                      ) : (
                        <p className="mt-2 text-[11px] text-slate-500">
                          <button
                            type="button"
                            onClick={() => onNavigate('/dang-nhap')}
                            className="text-cyan-400 underline underline-offset-2"
                          >
                            Đăng nhập
                          </button>{' '}
                          để bình luận bên dưới video.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </main>
  );
};
