import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Cpu,
  Download,
  FileText,
  Film,
  Image as ImageIcon,
  Loader2,
  Lock,
  LogIn,
  MessageSquare,
  Paperclip,
  RotateCcw,
  Send,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import {
  CHAT_MODEL_OPTIONS,
  DAILY_CHAT_LIMIT,
  DAILY_IMAGE_LIMIT,
  IMAGE_MODEL_OPTIONS,
  classifyAttachmentKind,
  detectImageIntent,
  formatFileSize,
} from '../shared/logic';
import type {
  ChatAttachmentPreview,
  ChatMessage,
  ChatModelId,
  ChatQuotaInfo,
  ImageModelId,
} from '../shared/types';
import { apiFetch } from '../utils/api';
import { MarkdownMessage } from './MarkdownMessage';
import type { AppRoute } from './Navbar';

interface ChatAIPageProps {
  onNavigate: (path: AppRoute) => void;
}

interface PendingAttachment extends ChatAttachmentPreview {
  file: File;
}

const MAX_CHAT_FILES = 5;
const MAX_CHAT_FILE_BYTES = 40 * 1024 * 1024;

const CHAT_SAMPLE_PROMPTS = [
  'Viết prompt tạo video điện ảnh',
  'Viết code web đơn giản',
  'Gợi ý công cụ AI miễn phí',
  'Tóm tắt & giải thích đoạn code',
];

const IMAGE_SAMPLE_PROMPTS = [
  'Tạo ảnh phong cách anime dưới ánh đèn neon',
  'Thành phố cyberpunk tương lai ban đêm',
  'Logo tối giản hiện đại cho thương hiệu AI',
  'Chú mèo phi hành gia lơ lửng ngoài vũ trụ',
];

const GeneratedImageCard: React.FC<{ imageUrl: string; prompt: string }> = ({
  imageUrl,
  prompt,
}) => {
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>('loading');
  const [downloading, setDownloading] = useState(false);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      if (imageUrl.startsWith('data:image/svg+xml')) {
        try {
          const img = new Image();
          await new Promise<void>((resolve, reject) => {
            img.onload = () => resolve();
            img.onerror = () => reject(new Error('SVG load error'));
            img.src = imageUrl;
          });
          const width = img.naturalWidth || 800;
          const height = img.naturalHeight || 600;
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            const pngUrl = canvas.toDataURL('image/png');
            const a = document.createElement('a');
            a.href = pngUrl;
            a.download = `ainawyin-ai-${Date.now()}.png`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            return;
          }
        } catch {
          // Fallback to direct SVG download below
        }
      }

      const resp = await fetch(imageUrl);
      const blob = await resp.blob();
      const isSvg = blob.type.includes('svg') || imageUrl.startsWith('data:image/svg+xml');
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = `ainawyin-ai-${Date.now()}.${isSvg ? 'svg' : 'png'}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objUrl);
    } catch {
      const a = document.createElement('a');
      a.href = imageUrl;
      a.download = `ainawyin-ai-${Date.now()}.png`;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.click();
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="mt-2 space-y-3">
      <div className="relative overflow-hidden rounded-xl border border-white/15 bg-black/50">
        {status === 'loading' && (
          <div className="flex aspect-square max-h-[380px] w-full flex-col items-center justify-center gap-3 p-6 text-slate-300">
            <Loader2 className="h-7 w-7 animate-spin text-fuchsia-400" />
            <p className="text-xs">Đang vẽ hình ảnh từ mô tả của bạn...</p>
          </div>
        )}

        {status === 'error' ? (
          <div className="flex aspect-video w-full flex-col items-center justify-center gap-2 p-6 text-center">
            <ImageIcon className="h-8 w-8 text-slate-500" />
            <p className="text-xs text-rose-300">
              Không tải được ảnh từ máy chủ tạo ảnh. Vui lòng thử lại sau giây lát.
            </p>
            <button
              type="button"
              onClick={() => setStatus('loading')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs text-white hover:bg-white/10"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Thử tải lại</span>
            </button>
          </div>
        ) : (
          <img
            src={imageUrl}
            alt={prompt}
            referrerPolicy="no-referrer"
            onLoad={() => setStatus('loaded')}
            onError={() => setStatus('error')}
            className={`max-h-[380px] w-full object-contain transition-opacity duration-300 ${
              status === 'loaded' ? 'relative opacity-100' : 'pointer-events-none absolute inset-0 opacity-0'
            }`}
          />
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="max-w-md truncate text-xs text-slate-400">Prompt: {prompt}</span>
        <button
          type="button"
          onClick={handleDownload}
          disabled={downloading || status === 'error'}
          className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/35 bg-cyan-500/15 px-3.5 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25 disabled:opacity-50"
        >
          <Download className="h-3.5 w-3.5" />
          <span>{downloading ? 'Đang tải...' : 'Tải ảnh về máy'}</span>
        </button>
      </div>
    </div>
  );
};

export const ChatAIPage: React.FC<ChatAIPageProps> = ({ onNavigate }) => {
  const { user, quota, imageQuota, setQuota, setImageQuota, loadingAuth } = useAuth();
  const [mode, setMode] = useState<'chat' | 'image'>('chat');
  const [selectedModel, setSelectedModel] = useState<ChatModelId>('auto');
  const [selectedImageModel, setSelectedImageModel] = useState<ImageModelId>('auto');

  // Two completely separate message histories, inputs, sending states, and error states
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [imageMessages, setImageMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [imageInput, setImageInput] = useState('');
  const [pendingFiles, setPendingFiles] = useState<PendingAttachment[]>([]);
  const [isDragging, setIsDragging] = useState(false);
  const [chatSending, setChatSending] = useState(false);
  const [imageSending, setImageSending] = useState(false);
  const [chatErrorState, setChatErrorState] = useState<{
    message: string;
    canSwitchModel?: boolean;
  } | null>(null);
  const [imageErrorState, setImageErrorState] = useState<{
    message: string;
    canSwitchModel?: boolean;
  } | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const bottomRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const createdUrlsRef = useRef<string[]>([]);

  const activeMessages = mode === 'image' ? imageMessages : chatMessages;
  const activeInput = mode === 'image' ? imageInput : chatInput;
  const activeSending = mode === 'image' ? imageSending : chatSending;
  const activeErrorState = mode === 'image' ? imageErrorState : chatErrorState;
  const activeQuota = mode === 'image' ? imageQuota : quota;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [mode, chatMessages, imageMessages, chatSending, imageSending]);

  useEffect(() => {
    const urls = createdUrlsRef.current;
    return () => {
      for (const u of urls) {
        URL.revokeObjectURL(u);
      }
    };
  }, []);

  const isExhausted = Boolean(user) && activeQuota.remaining <= 0;
  const isLocked = !user || isExhausted || activeSending;

  const setActiveInput = (val: string) => {
    if (mode === 'image') setImageInput(val);
    else setChatInput(val);
  };

  const handleCopyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore
    }
  };

  const addFiles = (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    setChatErrorState(null);
    setPendingFiles((prev) => {
      const next = [...prev];
      for (const file of incoming) {
        if (next.length >= MAX_CHAT_FILES) {
          setChatErrorState({
            message: `Tối đa ${MAX_CHAT_FILES} tệp đính kèm trong mỗi lượt gửi.`,
          });
          break;
        }
        if (file.size > MAX_CHAT_FILE_BYTES) {
          setChatErrorState({
            message: `Tệp "${file.name}" vượt quá giới hạn 40MB.`,
          });
          continue;
        }
        const kind = classifyAttachmentKind(file.type, file.name);
        let previewUrl: string | undefined;
        if (kind === 'image' || kind === 'video') {
          previewUrl = URL.createObjectURL(file);
          createdUrlsRef.current.push(previewUrl);
        }
        next.push({
          id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          file,
          name: file.name,
          mimeType: file.type || 'application/octet-stream',
          size: file.size,
          kind,
          previewUrl,
        });
      }
      return next;
    });
  };

  const removePendingFile = (id: string) => {
    setPendingFiles((prev) => prev.filter((item) => item.id !== id));
  };

  const runImageGeneration = async (
    cleanPrompt: string,
    imageModelOverride?: ImageModelId,
    redirectNotice?: string
  ) => {
    if (!user || !cleanPrompt || imageSending) return;
    if (imageQuota.remaining <= 0) {
      setImageInput(cleanPrompt);
      return;
    }

    const imageModelToUse = imageModelOverride ?? selectedImageModel;
    setImageErrorState(null);
    setImageInput('');

    const userMsg: ChatMessage = {
      id: `img-u-${Date.now()}`,
      role: 'user',
      mode: 'image',
      content: cleanPrompt,
      createdAt: new Date().toISOString(),
    };
    setImageMessages((prev) => [...prev, userMsg]);
    setImageSending(true);

    try {
      const res = await apiFetch<{
        imageUrl: string;
        prompt: string;
        modelUsed?: string;
        switchedNotice?: string;
        quota?: ChatQuotaInfo;
        imageQuota: ChatQuotaInfo;
      }>('/api/chat/image', {
        method: 'POST',
        body: JSON.stringify({ prompt: cleanPrompt, model: imageModelToUse }),
      });
      if (res.quota) setQuota(res.quota);
      setImageQuota(res.imageQuota);

      const combinedNotice = [redirectNotice, res.switchedNotice]
        .filter((s): s is string => Boolean(s && s.trim()))
        .join(' · ');

      const aiMsg: ChatMessage = {
        id: `img-a-${Date.now()}`,
        role: 'assistant',
        mode: 'image',
        content: `Đã tạo hình ảnh theo mô tả: **${res.prompt}**`,
        imageUrl: res.imageUrl,
        promptUsed: res.prompt,
        modelUsed: res.modelUsed || 'Tạo ảnh AI',
        switchedNotice: combinedNotice || undefined,
        createdAt: new Date().toISOString(),
      };
      setImageMessages((prev) => [...prev, aiMsg]);
    } catch (err) {
      const payload = (
        err as Error & { payload?: { imageQuota?: ChatQuotaInfo; canSwitchModel?: boolean } }
      ).payload;
      if (payload?.imageQuota) {
        setImageQuota(payload.imageQuota);
      }
      setImageErrorState({
        message:
          err instanceof Error
            ? err.message
            : 'Có lỗi xảy ra khi tạo hình ảnh.',
        canSwitchModel: payload?.canSwitchModel ?? true,
      });
    } finally {
      setImageSending(false);
    }
  };

  const sendPrompt = async (
    promptText: string,
    overrideMode?: 'chat' | 'image',
    overrideModel?: ChatModelId
  ) => {
    const activeMode = overrideMode ?? mode;
    const clean = promptText.trim();

    if (!user) return;
    if (activeMode === 'image') {
      await runImageGeneration(clean);
      return;
    }

    // Chat mode: if user asks to create/draw an image (without attached files), auto-switch to Tạo ảnh AI
    const filesToSend = [...pendingFiles];
    if (filesToSend.length === 0 && clean) {
      const intent = detectImageIntent(clean);
      if (intent.isImageRequest) {
        setChatInput('');
        setChatErrorState(null);
        setMode('image');
        await runImageGeneration(
          intent.extractedPrompt,
          selectedImageModel,
          'Đã tự động chuyển từ Trò chuyện AI sang mục Tạo ảnh AI theo yêu cầu của bạn'
        );
        return;
      }
    }

    if (quota.remaining <= 0 || chatSending) return;
    if (!clean && filesToSend.length === 0) return;

    const modelToUse = overrideModel ?? selectedModel;
    setChatErrorState(null);
    setChatInput('');
    if (filesToSend.length > 0) {
      setPendingFiles([]);
    }

    const attachmentsPreview: ChatAttachmentPreview[] = filesToSend.map(
      ({ id, name, mimeType, size, kind, previewUrl }) => ({
        id,
        name,
        mimeType,
        size,
        kind,
        previewUrl,
      })
    );

    const userMsg: ChatMessage = {
      id: `chat-u-${Date.now()}`,
      role: 'user',
      mode: 'chat',
      content: clean,
      attachments: attachmentsPreview.length > 0 ? attachmentsPreview : undefined,
      createdAt: new Date().toISOString(),
    };
    setChatMessages((prev) => [...prev, userMsg]);
    setChatSending(true);

    try {
      const history = chatMessages
        .filter((m) => m.content.trim().length > 0)
        .slice(-10)
        .map((m) => ({
          role: m.role === 'user' ? ('user' as const) : ('model' as const),
          text: m.content,
        }));

      let res: {
        reply: string;
        modelUsed?: string;
        switchedNotice?: string;
        quota: ChatQuotaInfo;
        imageQuota?: ChatQuotaInfo;
      };

      if (filesToSend.length > 0) {
        const formData = new FormData();
        formData.append('message', clean);
        formData.append('model', modelToUse);
        formData.append('history', JSON.stringify(history));
        for (const item of filesToSend) {
          formData.append('files', item.file, item.name);
        }
        res = await apiFetch('/api/chat', {
          method: 'POST',
          body: formData,
        });
      } else {
        res = await apiFetch('/api/chat', {
          method: 'POST',
          body: JSON.stringify({
            message: clean,
            history,
            model: modelToUse,
          }),
        });
      }

      setQuota(res.quota);
      if (res.imageQuota) setImageQuota(res.imageQuota);

      const aiMsg: ChatMessage = {
        id: `chat-a-${Date.now()}`,
        role: 'assistant',
        mode: 'chat',
        content: res.reply,
        modelUsed: res.modelUsed,
        switchedNotice: res.switchedNotice,
        createdAt: new Date().toISOString(),
      };
      setChatMessages((prev) => [...prev, aiMsg]);
    } catch (err) {
      const payload = (
        err as Error & {
          payload?: { quota?: ChatQuotaInfo; canSwitchModel?: boolean };
        }
      ).payload;
      if (payload?.quota) {
        setQuota(payload.quota);
      }
      setChatErrorState({
        message:
          err instanceof Error ? err.message : 'Có lỗi xảy ra khi xử lý yêu cầu.',
        canSwitchModel: payload?.canSwitchModel ?? true,
      });
    } finally {
      setChatSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendPrompt(activeInput);
  };

  const handleSampleClick = (label: string, targetMode: 'chat' | 'image') => {
    const targetQuota = targetMode === 'image' ? imageQuota : quota;
    if (!user || targetQuota.remaining <= 0) {
      if (targetMode === 'image') setImageInput(label);
      else setChatInput(label);
      return;
    }
    void sendPrompt(label, targetMode);
  };

  const handleSwitchModel = (nextModel: ChatModelId) => {
    setSelectedModel(nextModel);
    setChatErrorState(null);
  };

  const handleSwitchImageModel = (nextModel: ImageModelId) => {
    setSelectedImageModel(nextModel);
    setImageErrorState(null);
  };

  const canSend =
    !isLocked &&
    (activeInput.trim().length > 0 ||
      (mode === 'chat' && pendingFiles.length > 0));

  return (
    <main className="mx-auto flex h-[calc(100vh-4rem)] min-h-[580px] max-w-[1120px] flex-col px-4 py-4 sm:px-6 sm:py-5">
      {/* Top Chat Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/10 bg-[#0d0d16] p-4 sm:p-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase text-fuchsia-300">
            <Sparkles className="h-3.5 w-3.5" />
            <span>AiNawyin Chat AI</span>
          </div>
          <h1 className="mt-1 text-xl font-bold text-white sm:text-2xl">
            {mode === 'image'
              ? 'Tạo ảnh AI miễn phí'
              : 'Trò chuyện AI & Đính kèm đa phương tiện'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Quick Mode Switcher — 2 Separate Sections with Individual Quotas */}
          <div
            role="group"
            aria-label="Chế độ Chat AI"
            className="flex items-center gap-1 rounded-xl border border-white/10 bg-black/50 p-1"
          >
            <button
              type="button"
              data-testid="tab-chat-mode"
              onClick={() => setMode('chat')}
              aria-pressed={mode === 'chat'}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                mode === 'chat'
                  ? 'bg-gradient-to-r from-fuchsia-500 to-purple-600 text-white shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>Trò chuyện AI</span>
              <span className="rounded bg-black/25 px-1.5 py-0.5 text-[10px] tabular-nums">
                {user ? `${quota.remaining}/${quota.limit}` : `0/${DAILY_CHAT_LIMIT}`}
              </span>
            </button>
            <button
              type="button"
              data-testid="tab-image-mode"
              onClick={() => setMode('image')}
              aria-pressed={mode === 'image'}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                mode === 'image'
                  ? 'bg-gradient-to-r from-cyan-500 to-sky-600 text-white shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <ImageIcon className="h-3.5 w-3.5" />
              <span>Tạo ảnh AI</span>
              <span className="rounded bg-black/25 px-1.5 py-0.5 text-[10px] tabular-nums">
                {user ? `${imageQuota.remaining}/${imageQuota.limit}` : `0/${DAILY_IMAGE_LIMIT}`}
              </span>
            </button>
          </div>

          {/* Model Selector in Active Mode */}
          {mode === 'chat' ? (
            <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-black/50 px-2.5 py-1.5">
              <Cpu className="h-3.5 w-3.5 shrink-0 text-fuchsia-300" />
              <select
                aria-label="Chọn model AI"
                data-testid="chat-model-select"
                value={selectedModel}
                onChange={(e) => handleSwitchModel(e.target.value as ChatModelId)}
                className="max-w-[210px] bg-transparent text-xs font-medium text-slate-100 outline-none"
              >
                {CHAT_MODEL_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id} className="bg-[#0d0d16] text-white">
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-black/50 px-2.5 py-1.5">
              <Cpu className="h-3.5 w-3.5 shrink-0 text-cyan-300" />
              <select
                aria-label="Chọn model tạo ảnh AI"
                data-testid="image-model-select"
                value={selectedImageModel}
                onChange={(e) => handleSwitchImageModel(e.target.value as ImageModelId)}
                className="max-w-[210px] bg-transparent text-xs font-medium text-slate-100 outline-none"
              >
                {IMAGE_MODEL_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id} className="bg-[#0d0d16] text-white">
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Active Section Daily Quota Counter */}
          <div
            data-testid="chat-quota-badge"
            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold tabular-nums ${
              !user
                ? 'border-white/10 bg-white/5 text-slate-400'
                : activeQuota.remaining <= 0
                  ? 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                  : activeQuota.remaining <= 3
                    ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
                    : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
            }`}
          >
            <span>
              {user
                ? `Còn lại: ${activeQuota.remaining}/${activeQuota.limit} lượt ${mode === 'image' ? 'tạo ảnh' : 'chat'} hôm nay`
                : `Còn lại: 0/${mode === 'image' ? DAILY_IMAGE_LIMIT : DAILY_CHAT_LIMIT} lượt (cần đăng nhập)`}
            </span>
          </div>
        </div>
      </div>

      {/* Main Chat Container */}
      <div
        onDragOver={(e) => {
          if (mode === 'chat' && !isLocked) {
            e.preventDefault();
            setIsDragging(true);
          }
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          if (mode === 'chat' && !isLocked) {
            e.preventDefault();
            setIsDragging(false);
            if (e.dataTransfer.files?.length) {
              addFiles(e.dataTransfer.files);
            }
          }
        }}
        className={`relative mt-4 flex flex-1 flex-col overflow-hidden rounded-2xl border transition ${
          isDragging
            ? 'border-fuchsia-400 bg-[#121022]'
            : 'border-white/10 bg-[#0b0b13]'
        }`}
      >
        {/* Auth Lock Banner when not logged in */}
        {!loadingAuth && !user && (
          <div className="border-b border-amber-500/30 bg-amber-500/[0.08] p-4 sm:px-6">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <Lock className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
                <div>
                  <p className="text-sm font-semibold text-white">
                    Yêu cầu đăng nhập tài khoản AiNawyin
                  </p>
                  <p className="mt-0.5 text-xs text-slate-300">
                    Mỗi tài khoản có {DAILY_CHAT_LIMIT} lượt Trò chuyện AI (gửi ảnh, video, tệp) và {DAILY_IMAGE_LIMIT} lượt Tạo ảnh AI riêng biệt mỗi ngày.
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigate('/dang-nhap')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-white/15"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  <span>Đăng nhập</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/dang-ky')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-fuchsia-500 to-purple-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:opacity-95"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>Đăng ký</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Daily Limit Reached Banner for Active Mode */}
        {user && isExhausted && (
          <div className="border-b border-rose-500/35 bg-rose-500/10 p-4 text-center text-xs font-medium text-rose-200">
            {mode === 'image'
              ? `Bạn đã sử dụng hết ${DAILY_IMAGE_LIMIT}/${DAILY_IMAGE_LIMIT} lượt Tạo ảnh AI hôm nay. Bạn vẫn có thể dùng mục Trò chuyện AI (${quota.remaining}/${quota.limit} lượt còn lại)!`
              : `Bạn đã sử dụng hết ${DAILY_CHAT_LIMIT}/${DAILY_CHAT_LIMIT} lượt Trò chuyện AI hôm nay. Bạn vẫn có thể dùng mục Tạo ảnh AI (${imageQuota.remaining}/${imageQuota.limit} lượt còn lại)!`}
          </div>
        )}

        {/* Active Section Messages Feed or Empty State */}
        <div
          data-testid={mode === 'image' ? 'image-thread-feed' : 'chat-thread-feed'}
          className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-6"
        >
          {activeMessages.length === 0 ? (
            <div className="mx-auto flex max-w-2xl flex-col items-center justify-center py-8 text-center">
              <div
                className={`flex h-14 w-14 items-center justify-center rounded-2xl border ${
                  mode === 'image'
                    ? 'border-cyan-500/30 bg-cyan-500/10 text-cyan-300'
                    : 'border-fuchsia-500/30 bg-fuchsia-500/10 text-fuchsia-300'
                }`}
              >
                {mode === 'image' ? (
                  <ImageIcon className="h-7 w-7" />
                ) : (
                  <MessageSquare className="h-7 w-7" />
                )}
              </div>
              <h2 className="mt-4 text-lg font-bold text-white">
                {mode === 'image'
                  ? `Không gian Tạo ảnh AI (${DAILY_IMAGE_LIMIT} lượt/ngày)`
                  : `Không gian Trò chuyện AI (${DAILY_CHAT_LIMIT} lượt/ngày)`}
              </h2>
              <p className="mt-1.5 text-sm text-slate-400">
                {mode === 'image'
                  ? 'Khung tin nhắn Tạo ảnh AI tách biệt hoàn toàn với Trò chuyện AI. Dùng chung API OpenRouter Image, DeepAI & Vẽ SVG AI miễn phí.'
                  : 'Gửi câu hỏi, đính kèm ảnh, video hoặc tệp code/tài liệu. Nếu nhập lệnh vẽ/tạo ảnh, hệ thống sẽ tự động chuyển sang mục Tạo ảnh AI.'}
              </p>

              {/* 4 Quick Sample Prompts for the Active Side */}
              <div className="mt-6 grid w-full grid-cols-1 gap-2.5 sm:grid-cols-2">
                {(mode === 'image' ? IMAGE_SAMPLE_PROMPTS : CHAT_SAMPLE_PROMPTS).map(
                  (sampleLabel) => (
                    <button
                      key={sampleLabel}
                      type="button"
                      onClick={() => handleSampleClick(sampleLabel, mode)}
                      className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-left text-xs font-medium text-slate-200 transition hover:border-fuchsia-500/40 hover:bg-fuchsia-500/10 hover:text-white"
                    >
                      <span>{sampleLabel}</span>
                      <span className="shrink-0 rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] text-slate-400">
                        {mode === 'image' ? 'Tạo ảnh' : 'Chat'}
                      </span>
                    </button>
                  )
                )}
              </div>
            </div>
          ) : (
            activeMessages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-2xl p-4 sm:max-w-[78%] ${
                    msg.role === 'user'
                      ? mode === 'image'
                        ? 'bg-gradient-to-br from-cyan-600 to-sky-700 text-white'
                        : 'bg-gradient-to-br from-fuchsia-600 to-purple-700 text-white'
                      : 'border border-white/10 bg-[#12121d] text-slate-200'
                  }`}
                >
                  {msg.role === 'user' ? (
                    <div className="space-y-2.5">
                      {msg.attachments && msg.attachments.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {msg.attachments.map((att) => (
                            <div
                              key={att.id}
                              className="overflow-hidden rounded-xl border border-white/25 bg-black/25"
                            >
                              {att.kind === 'image' && att.previewUrl ? (
                                <img
                                  src={att.previewUrl}
                                  alt={att.name}
                                  className="max-h-44 max-w-[220px] object-cover"
                                />
                              ) : att.kind === 'video' && att.previewUrl ? (
                                <video
                                  src={att.previewUrl}
                                  controls
                                  className="max-h-44 max-w-[240px]"
                                />
                              ) : (
                                <div className="flex items-center gap-2 px-3 py-2 text-xs">
                                  <FileText className="h-4 w-4 shrink-0 text-fuchsia-100" />
                                  <div className="min-w-0">
                                    <p className="max-w-[160px] truncate font-medium">
                                      {att.name}
                                    </p>
                                    <p className="text-[10px] text-white/75">
                                      {formatFileSize(att.size)}
                                    </p>
                                  </div>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                      {msg.content && (
                        <p className="whitespace-pre-wrap text-sm">{msg.content}</p>
                      )}
                    </div>
                  ) : (
                    <div>
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-2 text-xs text-slate-400">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`font-semibold ${
                              msg.mode === 'image' ? 'text-cyan-300' : 'text-fuchsia-300'
                            }`}
                          >
                            {msg.mode === 'image'
                              ? 'AiNawyin · Tạo ảnh AI'
                              : 'AiNawyin · Chat AI'}
                          </span>
                          {msg.modelUsed && (
                            <span
                              data-testid="message-model-badge"
                              className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-[10px] font-medium text-cyan-300"
                            >
                              {msg.modelUsed}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleCopyText(msg.id, msg.content)}
                          className="inline-flex items-center gap-1 rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] text-slate-300 transition hover:bg-white/10 hover:text-white"
                        >
                          {copiedId === msg.id ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-400" />
                              <span>Đã chép</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              <span>Sao chép</span>
                            </>
                          )}
                        </button>
                      </div>

                      {msg.switchedNotice && (
                        <div className="mb-3 flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                          <span>{msg.switchedNotice}</span>
                        </div>
                      )}

                      <MarkdownMessage content={msg.content} />

                      {msg.mode === 'image' && msg.imageUrl && (
                        <GeneratedImageCard
                          imageUrl={msg.imageUrl}
                          prompt={msg.promptUsed || msg.content}
                        />
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))
          )}

          {activeSending && (
            <div className="flex justify-start">
              <div className="inline-flex items-center gap-2.5 rounded-2xl border border-white/10 bg-[#12121d] px-4 py-3 text-xs text-slate-300">
                <Loader2 className="h-4 w-4 animate-spin text-fuchsia-400" />
                <span>
                  {mode === 'image'
                    ? 'Đang tạo hình ảnh từ mô tả của bạn...'
                    : 'AI đang xử lý nội dung & tệp đính kèm...'}
                </span>
              </div>
            </div>
          )}

          {activeErrorState && (
            <div className="space-y-2.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
              <p>{activeErrorState.message}</p>
              {mode === 'chat' && activeErrorState.canSwitchModel && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleSwitchModel('groq:qwen/qwen3.8-27b')}
                    className="rounded-lg border border-cyan-400/40 bg-cyan-500/20 px-3 py-1.5 text-[11px] font-semibold text-cyan-200 transition hover:bg-cyan-500/30"
                  >
                    Chuyển sang Groq · Qwen 3.8 27B
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchModel('openrouter:meta/muse-ember-1.1:free')}
                    className="rounded-lg border border-emerald-400/40 bg-emerald-500/20 px-3 py-1.5 text-[11px] font-semibold text-emerald-200 transition hover:bg-emerald-500/30"
                  >
                    Chuyển sang OpenRouter · Muse Ember 1.1
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchModel('groq:openai/gpt-oss-120b')}
                    className="rounded-lg border border-white/20 bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-white/20"
                  >
                    Chuyển sang Groq · GPT OSS 120B
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchModel('auto')}
                    className="rounded-lg border border-fuchsia-400/40 bg-fuchsia-500/20 px-3 py-1.5 text-[11px] font-semibold text-fuchsia-200 transition hover:bg-fuchsia-500/30"
                  >
                    Dùng chế độ Tự động
                  </button>
                </div>
              )}
              {mode === 'image' && activeErrorState.canSwitchModel && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleSwitchImageModel('auto')}
                    className="rounded-lg border border-fuchsia-400/40 bg-fuchsia-500/20 px-3 py-1.5 text-[11px] font-semibold text-fuchsia-200 transition hover:bg-fuchsia-500/30"
                  >
                    Dùng chế độ Tự động
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchImageModel('groq:openai/gpt-oss-120b-svg')}
                    className="rounded-lg border border-cyan-400/40 bg-cyan-500/20 px-3 py-1.5 text-[11px] font-semibold text-cyan-200 transition hover:bg-cyan-500/30"
                  >
                    Chuyển sang Groq · Vẽ SVG AI miễn phí
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchImageModel('openrouter:free-svg')}
                    className="rounded-lg border border-emerald-400/40 bg-emerald-500/20 px-3 py-1.5 text-[11px] font-semibold text-emerald-200 transition hover:bg-emerald-500/30"
                  >
                    Chuyển sang OpenRouter · Vẽ SVG AI miễn phí
                  </button>
                </div>
              )}
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input Composer */}
        <form onSubmit={handleSubmit} className="border-t border-white/10 bg-[#08080f] p-3 sm:p-4">
          {/* Pending Attachments Preview Strip (Chat mode only) */}
          {mode === 'chat' && pendingFiles.length > 0 && (
            <div className="mb-3 flex flex-wrap gap-2">
              {pendingFiles.map((att) => (
                <div
                  key={att.id}
                  data-testid="pending-attachment-chip"
                  className="relative flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] p-1.5 pr-7 text-xs text-slate-200"
                >
                  {att.kind === 'image' && att.previewUrl ? (
                    <img
                      src={att.previewUrl}
                      alt={att.name}
                      className="h-9 w-9 rounded-lg object-cover"
                    />
                  ) : att.kind === 'video' ? (
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-fuchsia-500/20 text-fuchsia-300">
                      <Film className="h-4 w-4" />
                    </div>
                  ) : (
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-cyan-500/20 text-cyan-300">
                      <FileText className="h-4 w-4" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="max-w-[140px] truncate text-[11px] font-medium text-white">
                      {att.name}
                    </p>
                    <p className="text-[10px] text-slate-400">
                      {formatFileSize(att.size)}
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label={`Xóa tệp ${att.name}`}
                    onClick={() => removePendingFile(att.id)}
                    className="absolute right-1.5 top-1.5 rounded-full p-0.5 text-slate-400 hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex items-end gap-2">
            {mode === 'chat' && (
              <>
                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  data-testid="chat-file-input"
                  accept="image/*,video/*,.pdf,.txt,.md,.csv,.json,.js,.ts,.tsx,.jsx,.py,.html,.css,.xml,.yaml,.yml,.sql,.log,.sh"
                  onChange={(e) => {
                    if (e.target.files) addFiles(e.target.files);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={isLocked || pendingFiles.length >= MAX_CHAT_FILES}
                  onClick={() => fileInputRef.current?.click()}
                  title="Đính kèm ảnh, video hoặc tệp (tối đa 5 tệp, 40MB/tệp)"
                  aria-label="Đính kèm ảnh, video hoặc tệp"
                  className="inline-flex h-[46px] shrink-0 items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-medium text-slate-200 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <Paperclip className="h-4 w-4 text-fuchsia-300" />
                  <span className="hidden sm:inline">Đính kèm</span>
                </button>
              </>
            )}

            <textarea
              rows={2}
              value={activeInput}
              disabled={isLocked}
              onChange={(e) => setActiveInput(e.target.value)}
              onPaste={(e) => {
                if (mode === 'chat' && !isLocked && e.clipboardData?.files?.length) {
                  addFiles(e.clipboardData.files);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  void sendPrompt(activeInput);
                }
              }}
              placeholder={
                !user
                  ? 'Vui lòng đăng nhập để sử dụng Chat AI...'
                  : isExhausted
                    ? mode === 'image'
                      ? `Bạn đã hết ${DAILY_IMAGE_LIMIT}/${DAILY_IMAGE_LIMIT} lượt Tạo ảnh AI hôm nay...`
                      : `Bạn đã hết ${DAILY_CHAT_LIMIT}/${DAILY_CHAT_LIMIT} lượt Trò chuyện AI hôm nay...`
                    : mode === 'image'
                      ? 'Nhập mô tả bức ảnh muốn tạo (vd: Cô gái anime dưới ánh đèn neon)...'
                      : 'Nhập câu hỏi hoặc kéo thả / đính kèm ảnh, video, tệp code...'
              }
              className="flex-1 resize-none rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-fuchsia-500/60 disabled:cursor-not-allowed disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={!canSend}
              aria-label="Gửi tin nhắn"
              className={`inline-flex h-[46px] shrink-0 items-center gap-2 rounded-xl px-5 text-sm font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-45 ${
                mode === 'image'
                  ? 'bg-gradient-to-r from-cyan-500 to-sky-600 hover:opacity-95'
                  : 'bg-gradient-to-r from-fuchsia-500 to-purple-600 hover:opacity-95'
              }`}
            >
              <Send className="h-4 w-4" />
              <span className="hidden sm:inline">{mode === 'image' ? 'Tạo ảnh' : 'Gửi'}</span>
            </button>
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
            <span>
              {mode === 'image'
                ? 'Chế độ Tạo ảnh AI riêng biệt · OpenRouter Image, DeepAI & Vẽ SVG AI miễn phí'
                : 'Hỗ trợ ảnh, video, PDF, tệp code/text · Tự động chuyển sang Tạo ảnh AI khi yêu cầu vẽ/tạo ảnh'}
            </span>
            <span>
              Trò chuyện AI: {DAILY_CHAT_LIMIT} lượt/ngày · Tạo ảnh AI: {DAILY_IMAGE_LIMIT} lượt/ngày
            </span>
          </div>
        </form>
      </div>
    </main>
  );
};
