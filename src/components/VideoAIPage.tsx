import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clapperboard,
  Clock,
  Cpu,
  Download,
  Film,
  Loader2,
  Lock,
  Monitor,
  Sparkles,
  Trash2,
  UploadCloud,
  XCircle,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import {
  listGeneratedVideosFromFirestore,
  saveGeneratedVideoToFirestore,
  syncDailyQuotaToFirestore,
} from '../lib/firestoreService';
import {
  DAILY_VIDEO_LIMIT,
  VIDEO_ASPECT_RATIOS,
  VIDEO_FIXED_DURATION_SECONDS,
  VIDEO_FIXED_RESOLUTION,
  VIDEO_MODEL_OPTIONS,
  VIDEO_QUOTA_EXHAUSTED_MESSAGE,
  formatFileSize,
  getTimeUntilNextResetUtc7,
  getTodayDateKey,
  groupOptionsByProvider,
} from '../shared/logic';
import type { GeneratedVideoItem, VideoAspectRatio, VideoModelId } from '../shared/types';
import { apiFetch } from '../utils/api';
import type { AppRoute } from './Navbar';
import { useToast } from './ToastContext';

interface VideoAIPageProps {
  onNavigate: (path: AppRoute) => void;
}

const SAMPLE_VIDEO_PROMPTS = [
  'Cảnh quay flycam bay qua thành phố tương lai ánh đèn neon lúc hoàng hôn, mượt mà điện ảnh',
  'Chú mèo phi hành gia trôi lơ lửng giữa tinh vân đầy màu sắc, chuyển động chậm',
];

function mergeVideoHistories(
  serverVideos: GeneratedVideoItem[],
  firestoreVideos: GeneratedVideoItem[]
): GeneratedVideoItem[] {
  const map = new Map<string, GeneratedVideoItem>();
  for (const v of [...firestoreVideos, ...serverVideos]) {
    const prev = map.get(v.id);
    if (!prev || new Date(v.updatedAt).getTime() >= new Date(prev.updatedAt).getTime()) {
      map.set(v.id, v);
    }
  }
  return Array.from(map.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export const VideoAIPage: React.FC<VideoAIPageProps> = ({ onNavigate }) => {
  const { user, firebaseUser, videoQuota, setVideoQuota, videoResetInfo } = useAuth();
  const { notify } = useToast();

  const [selectedModel, setSelectedModel] = useState<VideoModelId>('auto');
  const [prompt, setPrompt] = useState('');
  const [aspectRatio, setAspectRatio] = useState<VideoAspectRatio>('16:9');
  const [refFile, setRefFile] = useState<File | null>(null);
  const [refPreviewUrl, setRefPreviewUrl] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const [history, setHistory] = useState<GeneratedVideoItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [activeJob, setActiveJob] = useState<GeneratedVideoItem | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [resetCountdown, setResetCountdown] = useState(videoResetInfo);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const pollTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setResetCountdown(videoResetInfo);
    const id = window.setInterval(() => {
      setResetCountdown(getTimeUntilNextResetUtc7());
    }, 30000);
    return () => window.clearInterval(id);
  }, [videoResetInfo]);

  useEffect(() => {
    return () => {
      if (refPreviewUrl) URL.revokeObjectURL(refPreviewUrl);
      if (pollTimerRef.current) window.clearTimeout(pollTimerRef.current);
    };
  }, [refPreviewUrl]);

  const loadQuotaAndHistory = useCallback(async () => {
    if (!user) {
      setHistory([]);
      return;
    }
    setLoadingHistory(true);
    try {
      const [serverData, fsVideos] = await Promise.all([
        apiFetch<{
          videoQuota: typeof videoQuota;
          resetInfo?: typeof videoResetInfo;
          videos: GeneratedVideoItem[];
        }>('/api/video/quota'),
        firebaseUser?.uid
          ? listGeneratedVideosFromFirestore(firebaseUser.uid).catch(() => [])
          : Promise.resolve([]),
      ]);

      if (serverData.videoQuota) setVideoQuota(serverData.videoQuota);
      if (serverData.resetInfo) setResetCountdown(serverData.resetInfo);

      const merged = mergeVideoHistories(serverData.videos || [], fsVideos);
      setHistory(merged);
      setActiveJob((prev) => {
        if (!prev) return merged[0] || null;
        return merged.find((item) => item.id === prev.id) || prev;
      });
    } catch {
      // ignore initial fetch hiccups
    } finally {
      setLoadingHistory(false);
    }
  }, [user, firebaseUser?.uid, setVideoQuota]);

  useEffect(() => {
    void loadQuotaAndHistory();
  }, [loadQuotaAndHistory]);

  const stopPolling = () => {
    if (pollTimerRef.current) {
      window.clearTimeout(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  const pollJobStatus = useCallback(
    async (jobId: string) => {
      try {
        const res = await apiFetch<{
          job: GeneratedVideoItem;
          videoQuota: typeof videoQuota;
          resetInfo?: typeof videoResetInfo;
        }>(`/api/video/status/${encodeURIComponent(jobId)}`);

        const updatedJob = res.job;
        setActiveJob(updatedJob);
        setHistory((prev) => mergeVideoHistories([updatedJob], prev));
        if (res.videoQuota) setVideoQuota(res.videoQuota);
        if (res.resetInfo) setResetCountdown(res.resetInfo);

        if (updatedJob.status === 'queued' || updatedJob.status === 'processing') {
          pollTimerRef.current = window.setTimeout(() => {
            void pollJobStatus(jobId);
          }, 2500);
          return;
        }

        if (firebaseUser?.emailVerified) {
          void saveGeneratedVideoToFirestore(firebaseUser.uid, updatedJob).catch(() => {});
          if (res.videoQuota) {
            void syncDailyQuotaToFirestore(firebaseUser.uid, getTodayDateKey(), {
              chatUsed: 0,
              imageUsed: 0,
              videoUsed: res.videoQuota.used,
            }).catch(() => {});
          }
        }

        if (updatedJob.status === 'completed') {
          notify({
            kind: 'success',
            title: 'Tạo video hoàn tất',
            message: `Video ${VIDEO_FIXED_DURATION_SECONDS} giây (${VIDEO_FIXED_RESOLUTION}) đã sẵn sàng xem trước và tải về.`,
          });
        } else if (updatedJob.status === 'failed') {
          notify({
            kind: 'error',
            title: 'Không thể tạo video',
            message:
              updatedJob.errorMessage ||
              'API tạo video chưa phản hồi thành công. Lượt hôm nay của bạn không bị trừ.',
          });
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Mất kết nối khi kiểm tra tiến trình video.';
        setFormError(msg);
      }
    },
    [firebaseUser, notify, setVideoQuota]
  );

  const handleSelectRefFile = (file: File | null) => {
    setFormError(null);
    if (!file) {
      if (refPreviewUrl) URL.revokeObjectURL(refPreviewUrl);
      setRefFile(null);
      setRefPreviewUrl(null);
      return;
    }

    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type.toLowerCase())) {
      setFormError('Ảnh tham chiếu chỉ hỗ trợ định dạng PNG, JPG hoặc WEBP.');
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setFormError('Ảnh tham chiếu không được vượt quá 15MB.');
      return;
    }

    if (refPreviewUrl) URL.revokeObjectURL(refPreviewUrl);
    setRefFile(file);
    setRefPreviewUrl(URL.createObjectURL(file));
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer.files?.[0];
    if (dropped) handleSelectRefFile(dropped);
  };

  const selectedModelMeta = useMemo(
    () => VIDEO_MODEL_OPTIONS.find((m) => m.id === selectedModel) || VIDEO_MODEL_OPTIONS[0],
    [selectedModel]
  );

  const isProcessingActive =
    activeJob?.status === 'queued' || activeJob?.status === 'processing';
  const remaining = user ? videoQuota.remaining : 0;
  const isQuotaExhausted = Boolean(user && remaining <= 0);

  const handleGenerateVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!user) {
      onNavigate('/dang-nhap');
      return;
    }
    if (remaining <= 0) {
      setFormError(VIDEO_QUOTA_EXHAUSTED_MESSAGE);
      notify({
        kind: 'warning',
        title: 'Đã hết lượt tạo video hôm nay',
        message: VIDEO_QUOTA_EXHAUSTED_MESSAGE,
      });
      return;
    }
    if (!prompt.trim() && !refFile) {
      setFormError('Vui lòng nhập mô tả video (prompt) hoặc tải lên ảnh tham chiếu.');
      return;
    }

    stopPolling();
    setSubmitting(true);
    try {
      const formData = new FormData();
      formData.append('prompt', prompt.trim());
      formData.append('aspectRatio', aspectRatio);
      formData.append('model', selectedModel);
      if (refFile) {
        formData.append('referenceImage', refFile);
      }

      const res = await apiFetch<{
        job: GeneratedVideoItem;
        videoQuota: typeof videoQuota;
        resetInfo?: typeof videoResetInfo;
      }>('/api/video/generate', {
        method: 'POST',
        body: formData,
      });

      setActiveJob(res.job);
      setHistory((prev) => mergeVideoHistories([res.job], prev));
      if (res.videoQuota) setVideoQuota(res.videoQuota);
      if (res.resetInfo) setResetCountdown(res.resetInfo);

      if (firebaseUser?.emailVerified) {
        void saveGeneratedVideoToFirestore(firebaseUser.uid, res.job).catch(() => {});
      }

      pollTimerRef.current = window.setTimeout(() => {
        void pollJobStatus(res.job.id);
      }, 1500);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Không thể khởi tạo tác vụ tạo video.';
      setFormError(msg);
      notify({
        kind: 'error',
        title: 'Chưa thể bắt đầu tạo video',
        message: msg,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadVideo = async (videoUrl: string, id: string) => {
    try {
      const a = document.createElement('a');
      a.href = videoUrl;
      a.download = `ainawyin-video-${id}.mp4`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch {
      window.open(videoUrl, '_blank', 'noopener,noreferrer');
    }
  };

  return (
    <main className="mx-auto max-w-[1280px] px-4 py-6 sm:px-6">
      {/* Studio Header Card */}
      <section className="rounded-3xl border border-white/10 bg-gradient-to-br from-[#120d1f] via-[#0c0c16] to-[#09131c] p-6 sm:p-8 shadow-2xl">
        <div className="inline-flex items-center gap-2 text-xs font-bold tracking-wider text-fuchsia-300 uppercase">
          <Clapperboard className="h-4 w-4" />
          <span>AINAWYIN 2.0 · STUDIO VIDEO</span>
        </div>

        <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
          Tạo video AI
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-slate-300">
          Tạo video từ mô tả văn bản hoặc tải lên ảnh tham chiếu — xử lý bất đồng bộ qua máy chủ bảo mật và lưu lịch sử riêng theo tài khoản.
        </p>

        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          <div
            data-testid="video-quota-badge"
            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold tabular-nums ${
              isQuotaExhausted
                ? 'border-rose-500/40 bg-rose-500/15 text-rose-200'
                : 'border-white/15 bg-white/[0.04] text-slate-200'
            }`}
          >
            <Film className="h-3.5 w-3.5 text-fuchsia-300" />
            <span>
              Lượt tạo còn lại: {remaining}/{DAILY_VIDEO_LIMIT} video hôm nay
            </span>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-slate-400">
            <Clock className="h-3.5 w-3.5 text-cyan-300" />
            <span>
              Đặt lại sau {resetCountdown.hours} giờ {resetCountdown.minutes} phút (00:00 UTC+7)
            </span>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('/chat-ai')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-3.5 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/20"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Chuyển sang Chat &amp; Tạo ảnh</span>
          </button>
        </div>
      </section>

      {/* Guest Auth Prompt */}
      {!user && (
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-500/35 bg-amber-500/[0.08] p-4 sm:px-5">
          <div className="flex items-start gap-3">
            <Lock className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
            <div>
              <p className="text-sm font-bold text-amber-200">
                Đăng nhập để sử dụng Tạo video AI
              </p>
              <p className="mt-0.5 text-xs text-slate-300">
                Mỗi tài khoản có {DAILY_VIDEO_LIMIT} lượt tạo video/ngày ({VIDEO_FIXED_DURATION_SECONDS} giây · {VIDEO_FIXED_RESOLUTION}) và tự động lưu toàn bộ lịch sử video đã tạo.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('/dang-nhap')}
              className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-white transition hover:bg-white/10"
            >
              Đăng nhập
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/dang-ky')}
              className="rounded-xl bg-gradient-to-r from-fuchsia-500 to-purple-600 px-4 py-2 text-xs font-semibold text-white shadow-md shadow-fuchsia-500/25 transition hover:opacity-95"
            >
              Đăng ký
            </button>
          </div>
        </div>
      )}

      {/* Exact Exhausted Quota Banner */}
      {isQuotaExhausted && (
        <div
          role="alert"
          data-testid="video-quota-exhausted"
          className="mt-5 flex items-center gap-3 rounded-2xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-sm font-semibold text-rose-200"
        >
          <AlertTriangle className="h-5 w-5 shrink-0 text-rose-400" />
          <span>{VIDEO_QUOTA_EXHAUSTED_MESSAGE}</span>
        </div>
      )}

      {/* Main 2-column Studio */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Creation Controls */}
        <form
          onSubmit={handleGenerateVideo}
          className="space-y-5 rounded-2xl border border-white/10 bg-[#0d0d16] p-5 lg:col-span-5"
        >
          <div>
            <label
              htmlFor="video-model-select"
              className="block text-xs font-semibold text-slate-200"
            >
              Mô hình tạo video AI
            </label>
            <div className="relative mt-2">
              <Cpu className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fuchsia-400" />
              <select
                id="video-model-select"
                value={selectedModel}
                onChange={(e) => setSelectedModel(e.target.value as VideoModelId)}
                className="w-full rounded-xl border border-white/15 bg-black/50 py-2.5 pl-9 pr-8 text-xs font-medium text-white outline-none focus:border-fuchsia-500/60"
              >
                {groupOptionsByProvider(VIDEO_MODEL_OPTIONS).map((group) =>
                  group.provider === 'Tự động' ? (
                    group.items.map((m) => (
                      <option key={m.id} value={m.id} className="bg-[#0d0d16] text-white">
                        {m.label}
                      </option>
                    ))
                  ) : (
                    <optgroup
                      key={group.provider}
                      label={`${group.provider} (${group.items.length})`}
                      className="bg-[#0d0d16] text-slate-300"
                    >
                      {group.items.map((m) => (
                        <option key={m.id} value={m.id} className="bg-[#0d0d16] text-white">
                          {m.label}
                        </option>
                      ))}
                    </optgroup>
                  )
                )}
              </select>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
              {selectedModelMeta.supportsReferenceImage
                ? 'Hỗ trợ cả mô tả văn bản (Text-to-Video) và ảnh tham chiếu (Image-to-Video).'
                : 'Mô hình này ưu tiên mô tả văn bản (Text-to-Video). Nếu cần dùng ảnh tham chiếu, hãy chọn Tự động hoặc Wan 2.2 TI2V.'}
            </p>
          </div>

          <div>
            <label
              htmlFor="video-prompt-input"
              className="block text-xs font-semibold text-slate-200"
            >
              Mô tả video (Prompt)
            </label>
            <textarea
              id="video-prompt-input"
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Mô tả chi tiết bối cảnh, chuyển động máy quay, ánh sáng, phong cách..."
              className="mt-2 w-full resize-none rounded-xl border border-white/15 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-fuchsia-500/60"
            />
            <div className="mt-2 flex flex-col gap-1.5">
              {SAMPLE_VIDEO_PROMPTS.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => setPrompt(sample)}
                  className="truncate rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-left text-[11px] text-slate-300 transition hover:border-fuchsia-500/35 hover:text-white"
                >
                  {sample}
                </button>
              ))}
            </div>
          </div>

          {/* Reference Image Upload */}
          <div>
            <span className="block text-xs font-semibold text-slate-200">
              Hình ảnh tham chiếu (không bắt buộc)
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => handleSelectRefFile(e.target.files?.[0] || null)}
              className="hidden"
            />

            {!refFile || !refPreviewUrl ? (
              <div
                role="button"
                tabIndex={0}
                onClick={() => fileInputRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`mt-2 flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-4 py-6 text-center transition ${
                  isDragging
                    ? 'border-cyan-400 bg-cyan-500/10'
                    : 'border-white/15 bg-black/35 hover:border-cyan-400/50 hover:bg-black/50'
                }`}
              >
                <UploadCloud className="h-6 w-6 text-cyan-400" />
                <p className="mt-2 text-xs text-slate-300">
                  Nhấn hoặc kéo thả ảnh tham chiếu (PNG, JPG, WEBP · tối đa 15MB)
                </p>
              </div>
            ) : (
              <div className="mt-2 flex items-center gap-3 rounded-xl border border-cyan-500/35 bg-black/50 p-2.5">
                <img
                  src={refPreviewUrl}
                  alt="Ảnh tham chiếu video"
                  className="h-16 w-16 shrink-0 rounded-lg object-cover"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-white">{refFile.name}</p>
                  <p className="text-[11px] text-slate-400">{formatFileSize(refFile.size)}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleSelectRefFile(null)}
                  aria-label="Xóa ảnh tham chiếu"
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-500/10 px-2.5 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/20"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Xóa</span>
                </button>
              </div>
            )}
          </div>

          {/* Aspect Ratio */}
          <div>
            <span className="block text-xs font-semibold text-slate-200">Tỷ lệ khung hình</span>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {VIDEO_ASPECT_RATIOS.map((ar) => {
                const active = aspectRatio === ar.value;
                return (
                  <button
                    key={ar.value}
                    type="button"
                    onClick={() => setAspectRatio(ar.value)}
                    className={`rounded-xl border px-2.5 py-2 text-center transition ${
                      active
                        ? 'border-fuchsia-500/60 bg-fuchsia-500/20 text-white'
                        : 'border-white/10 bg-black/40 text-slate-300 hover:border-white/25'
                    }`}
                  >
                    <p className="text-xs font-bold">{ar.label}</p>
                    <p className="mt-0.5 text-[10px] text-slate-400">
                      {ar.dimensions480p.width}×{ar.dimensions480p.height}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Fixed Read-Only Duration & Resolution */}
          <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-white/10 bg-black/35 p-3">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-cyan-300" />
              <div>
                <p className="text-[10px] text-slate-400">Thời lượng</p>
                <p data-testid="video-fixed-duration" className="text-xs font-bold text-white">
                  {VIDEO_FIXED_DURATION_SECONDS} giây (Cố định)
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Monitor className="h-4 w-4 text-fuchsia-300" />
              <div>
                <p className="text-[10px] text-slate-400">Độ phân giải</p>
                <p data-testid="video-fixed-resolution" className="text-xs font-bold text-white">
                  {VIDEO_FIXED_RESOLUTION} (Cố định)
                </p>
              </div>
            </div>
          </div>

          {formError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2.5 text-xs leading-relaxed text-rose-200"
            >
              {formError}
            </div>
          )}

          <button
            type="submit"
            disabled={!user || isQuotaExhausted || submitting || isProcessingActive}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-fuchsia-500 to-purple-600 px-4 py-3 text-sm font-bold text-white shadow-lg shadow-fuchsia-500/25 transition hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-45"
          >
            {submitting || isProcessingActive ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Đang xử lý tạo video...</span>
              </>
            ) : (
              <>
                <Clapperboard className="h-4 w-4" />
                <span>Tạo video AI</span>
              </>
            )}
          </button>
        </form>

        {/* Right: Preview & Live Progress */}
        <section className="flex flex-col rounded-2xl border border-white/10 bg-[#0d0d16] p-5 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Film className="h-4 w-4 text-cyan-400" />
              <span>Xem trước &amp; Tiến trình xử lý</span>
            </div>
            {activeJob && (
              <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[11px] font-medium text-slate-300">
                {activeJob.aspectRatio} · {activeJob.duration}s · {activeJob.resolution}
              </span>
            )}
          </div>

          {!activeJob ? (
            <div className="mt-5 flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-black/25 p-10 text-center min-h-[340px]">
              <Clapperboard className="h-10 w-10 text-fuchsia-400/80" />
              <h2 className="mt-3 text-sm font-bold text-white">Chưa có video nào đang chọn</h2>
              <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-400">
                Nhập mô tả ở khung bên trái (có thể kèm ảnh tham chiếu) rồi nhấn Tạo video AI, hoặc chọn một video trong lịch sử của bạn bên dưới.
              </p>
            </div>
          ) : (
            <div className="mt-5 flex flex-1 flex-col justify-between gap-4">
              {(activeJob.status === 'queued' || activeJob.status === 'processing') && (
                <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-cyan-500/30 bg-cyan-500/[0.05] p-8 text-center min-h-[300px]">
                  <Loader2 className="h-10 w-10 animate-spin text-cyan-400" />
                  <p className="mt-3 text-sm font-bold text-white">
                    {activeJob.status === 'queued'
                      ? 'Đang xếp hàng gửi tới API tạo video...'
                      : 'AI đang dựng video của bạn...'}
                  </p>
                  <div className="mt-4 w-full max-w-sm overflow-hidden rounded-full bg-white/10 h-2.5">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-fuchsia-500 transition-all duration-500"
                      style={{ width: `${Math.max(10, Math.min(100, activeJob.progress || 15))}%` }}
                    />
                  </div>
                  <p className="mt-2 text-xs text-slate-300 tabular-nums">
                    Tiến trình: {activeJob.progress}% · Mô hình: {activeJob.modelUsed}
                  </p>
                  <p className="mt-2 text-[11px] text-slate-400">
                    Lượt tạo video hôm nay chỉ được trừ khi video hoàn thành thành công.
                  </p>
                </div>
              )}

              {activeJob.status === 'completed' && activeJob.videoUrl && (
                <div className="space-y-4">
                  <div className="overflow-hidden rounded-2xl border border-emerald-500/35 bg-black">
                    <video
                      src={activeJob.videoUrl}
                      controls
                      playsInline
                      className="max-h-[420px] w-full bg-black object-contain"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/35 p-3.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Hoàn thành · {activeJob.modelUsed}</span>
                      </div>
                      <p className="mt-1 truncate text-xs text-slate-300">{activeJob.prompt}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        void handleDownloadVideo(activeJob.videoUrl!, activeJob.id)
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-md transition hover:opacity-95"
                    >
                      <Download className="h-3.5 w-3.5" />
                      <span>Tải video về máy</span>
                    </button>
                  </div>
                </div>
              )}

              {activeJob.status === 'failed' && (
                <div className="flex flex-1 flex-col items-center justify-center rounded-2xl border border-rose-500/35 bg-rose-500/[0.08] p-8 text-center min-h-[300px]">
                  <XCircle className="h-10 w-10 text-rose-400" />
                  <h2 className="mt-3 text-base font-bold text-rose-200">
                    Tạo video chưa thành công
                  </h2>
                  <p className="mt-2 max-w-lg text-xs leading-relaxed text-slate-200">
                    {activeJob.errorMessage ||
                      'API tạo video hiện không phản hồi hoặc chưa được cấu hình khóa hợp lệ trên máy chủ.'}
                  </p>
                  <p className="mt-3 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-medium text-emerald-300">
                    Lượt tạo video hôm nay của bạn không bị trừ.
                  </p>
                </div>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Saved User Video History */}
      <section className="mt-8 rounded-2xl border border-white/10 bg-[#0d0d16] p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-white">Lịch sử tạo video của bạn</h2>
            <p className="text-xs text-slate-400">
              Lưu riêng theo từng tài khoản và đồng bộ với Firebase Cloud Firestore.
            </p>
          </div>
          {loadingHistory && (
            <span className="inline-flex items-center gap-1.5 text-xs text-slate-400">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Đang tải...
            </span>
          )}
        </div>

        {!user ? (
          <p className="mt-4 text-xs text-slate-400">
            Vui lòng đăng nhập để xem lại các video AI đã tạo của riêng bạn.
          </p>
        ) : history.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-white/10 bg-black/25 p-6 text-center text-xs text-slate-400">
            Bạn chưa có video AI nào trong lịch sử.
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {history.map((item) => {
              const selected = activeJob?.id === item.id;
              return (
                <article
                  key={item.id}
                  className={`flex flex-col justify-between rounded-xl border p-3.5 transition ${
                    selected
                      ? 'border-fuchsia-500/60 bg-fuchsia-500/10'
                      : 'border-white/10 bg-black/35 hover:border-white/25'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span
                        className={`rounded-full px-2 py-0.5 font-semibold ${
                          item.status === 'completed'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : item.status === 'failed'
                              ? 'bg-rose-500/15 text-rose-300'
                              : 'bg-cyan-500/15 text-cyan-300'
                        }`}
                      >
                        {item.status === 'completed'
                          ? 'Hoàn thành'
                          : item.status === 'failed'
                            ? 'Thất bại'
                            : 'Đang xử lý'}
                      </span>
                      <span className="text-slate-400">
                        {item.aspectRatio} · {item.duration}s · {item.resolution}
                      </span>
                    </div>
                    <p className="mt-2 line-clamp-2 text-xs font-medium text-white">
                      {item.prompt || 'Video từ ảnh tham chiếu'}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">{item.modelUsed}</p>
                  </div>

                  <div className="mt-3 flex items-center gap-2 border-t border-white/10 pt-2.5">
                    <button
                      type="button"
                      onClick={() => setActiveJob(item)}
                      className="flex-1 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-white/10"
                    >
                      Xem chi tiết
                    </button>
                    {item.status === 'completed' && item.videoUrl && (
                      <button
                        type="button"
                        onClick={() => void handleDownloadVideo(item.videoUrl!, item.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/35 bg-cyan-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/25"
                      >
                        <Download className="h-3 w-3" />
                        <span>Tải về</span>
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
};
