import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Cpu,
  Download,
  Edit3,
  FileText,
  Film,
  History,
  Image as ImageIcon,
  Loader2,
  Lock,
  LogIn,
  MailCheck,
  MessageSquare,
  Paperclip,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  UserPlus,
  Video,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import {
  deleteConversationInFirestore,
  listConversationsFromFirestore,
  loadConversationMessagesFromFirestore,
  renameConversationInFirestore,
  saveGeneratedImageToFirestore,
  syncDailyQuotaToFirestore,
  upsertConversationWithMessageInFirestore,
} from '../lib/firestoreService';
import {
  CHAT_MODEL_OPTIONS,
  DAILY_CHAT_LIMIT,
  DAILY_IMAGE_LIMIT,
  IMAGE_MODEL_OPTIONS,
  buildConversationTitle,
  classifyAttachmentKind,
  detectImageIntent,
  formatFileSize,
  getTodayDateKey,
  groupOptionsByProvider,
  resolveImageGenerationPrompt,
} from '../shared/logic';
import type {
  ChatAttachmentPreview,
  ChatConversationItem,
  ChatMessage,
  ChatModelId,
  ChatQuotaInfo,
  ImageModelId,
} from '../shared/types';
import { apiFetch } from '../utils/api';
import { MarkdownMessage } from './MarkdownMessage';
import type { AppRoute } from './Navbar';
import { useToast } from './ToastContext';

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

function getLocalConvKey(userId: string) {
  return `ainawyin_convs_${userId}`;
}

function getLocalMsgsKey(userId: string, convId: string) {
  return `ainawyin_msgs_${userId}_${convId}`;
}

function readLocalConvs(userId: string): ChatConversationItem[] {
  try {
    const raw = localStorage.getItem(getLocalConvKey(userId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalConvs(userId: string, convs: ChatConversationItem[]) {
  try {
    localStorage.setItem(getLocalConvKey(userId), JSON.stringify(convs.slice(0, 40)));
  } catch {
    // ignore
  }
}

function readLocalMsgs(userId: string, convId: string): ChatMessage[] {
  try {
    const raw = localStorage.getItem(getLocalMsgsKey(userId, convId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalMsgs(userId: string, convId: string, msgs: ChatMessage[]) {
  try {
    localStorage.setItem(getLocalMsgsKey(userId, convId), JSON.stringify(msgs.slice(-80)));
  } catch {
    // ignore
  }
}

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
  const {
    user,
    firebaseUser,
    quota,
    imageQuota,
    videoQuota,
    setQuota,
    setImageQuota,
    loadingAuth,
    resendVerificationEmail,
  } = useAuth();
  const { notify } = useToast();

  const [mode, setMode] = useState<'chat' | 'image'>('chat');
  const [selectedModel, setSelectedModel] = useState<ChatModelId>('auto');
  const [selectedImageModel, setSelectedImageModel] = useState<ImageModelId>('auto');

  const [conversations, setConversations] = useState<ChatConversationItem[]>([]);
  const [activeChatConvId, setActiveChatConvId] = useState<string>(
    () => `conv_chat_${Date.now()}`
  );
  const [activeImageConvId, setActiveImageConvId] = useState<string>(
    () => `conv_img_${Date.now()}`
  );
  const [showHistoryDrawer, setShowHistoryDrawer] = useState(false);
  const [renamingConvId, setRenamingConvId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [sendingVerify, setSendingVerify] = useState(false);

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [imageMessages, setImageMessages] = useState<ChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [imageInput, setImageInput] = useState('');
  const [pendingChatFiles, setPendingChatFiles] = useState<PendingAttachment[]>([]);
  const [pendingImageFiles, setPendingImageFiles] = useState<PendingAttachment[]>([]);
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

  const userStorageKey = user?.uid || user?.id || '';
  const activeConvId = mode === 'image' ? activeImageConvId : activeChatConvId;
  const activeMessages = mode === 'image' ? imageMessages : chatMessages;
  const activeInput = mode === 'image' ? imageInput : chatInput;
  const activePendingFiles = mode === 'image' ? pendingImageFiles : pendingChatFiles;
  const activeSending = mode === 'image' ? imageSending : chatSending;
  const activeErrorState = mode === 'image' ? imageErrorState : chatErrorState;
  const activeQuota = mode === 'image' ? imageQuota : quota;

  // Load saved conversations on sign-in
  useEffect(() => {
    if (!userStorageKey) {
      setConversations([]);
      setChatMessages([]);
      setImageMessages([]);
      return;
    }

    let cancelled = false;
    setLoadingHistory(true);
    const localList = readLocalConvs(userStorageKey);
    if (localList.length > 0) {
      setConversations(localList);
    }

    if (firebaseUser) {
      listConversationsFromFirestore(firebaseUser.uid)
        .then((remoteList) => {
          if (cancelled) return;
          if (remoteList.length > 0) {
            setConversations(remoteList);
            writeLocalConvs(userStorageKey, remoteList);
          }
        })
        .catch(() => {
          // Keep local cache
        })
        .finally(() => {
          if (!cancelled) setLoadingHistory(false);
        });
    } else {
      setLoadingHistory(false);
    }

    return () => {
      cancelled = true;
    };
  }, [userStorageKey, firebaseUser]);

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

  const persistMessage = useCallback(
    async (
      convId: string,
      convMode: 'chat' | 'image',
      modelUsed: string,
      titleSeed: string,
      newMessage: ChatMessage,
      allMessagesAfter: ChatMessage[]
    ) => {
      if (!userStorageKey) return;
      const nowIso = new Date().toISOString();
      const existing = conversations.find((c) => c.id === convId);
      const title = existing?.title || buildConversationTitle(titleSeed, convMode === 'image' ? 'Tạo ảnh AI' : 'Cuộc trò chuyện AI');
      const preview = (newMessage.content || titleSeed || 'Tệp đính kèm').slice(0, 140);

      const updatedConv: ChatConversationItem = {
        id: convId,
        uid: userStorageKey,
        title,
        mode: convMode,
        modelId: modelUsed,
        messageCount: allMessagesAfter.length,
        lastMessagePreview: preview,
        createdAt: existing?.createdAt || nowIso,
        updatedAt: nowIso,
      };

      setConversations((prev) => {
        const filtered = prev.filter((c) => c.id !== convId);
        const next = [updatedConv, ...filtered];
        writeLocalConvs(userStorageKey, next);
        return next;
      });
      writeLocalMsgs(userStorageKey, convId, allMessagesAfter);

      if (firebaseUser?.emailVerified) {
        await upsertConversationWithMessageInFirestore(
          firebaseUser.uid,
          updatedConv,
          newMessage
        ).catch(() => {});
      }
    },
    [userStorageKey, conversations, firebaseUser]
  );

  const handleStartNewConversation = (targetMode: 'chat' | 'image' = mode) => {
    const freshId = `conv_${targetMode}_${Date.now()}`;
    if (targetMode === 'image') {
      setActiveImageConvId(freshId);
      setImageMessages([]);
      setImageErrorState(null);
    } else {
      setActiveChatConvId(freshId);
      setChatMessages([]);
      setChatErrorState(null);
    }
    setShowHistoryDrawer(false);
  };

  const handleOpenConversation = async (conv: ChatConversationItem) => {
    if (!userStorageKey) return;
    setMode(conv.mode);
    if (conv.mode === 'image') {
      setActiveImageConvId(conv.id);
    } else {
      setActiveChatConvId(conv.id);
    }
    setShowHistoryDrawer(false);

    const localMsgs = readLocalMsgs(userStorageKey, conv.id);
    if (conv.mode === 'image') setImageMessages(localMsgs);
    else setChatMessages(localMsgs);

    if (firebaseUser) {
      try {
        const remoteMsgs = await loadConversationMessagesFromFirestore(firebaseUser.uid, conv.id);
        if (remoteMsgs.length > 0) {
          if (conv.mode === 'image') setImageMessages(remoteMsgs);
          else setChatMessages(remoteMsgs);
          writeLocalMsgs(userStorageKey, conv.id, remoteMsgs);
        }
      } catch {
        // Keep local cache
      }
    }
  };

  const handleRenameConversation = async (convId: string) => {
    const clean = renameText.trim();
    setRenamingConvId(null);
    if (!clean || !userStorageKey) return;
    setConversations((prev) => {
      const next = prev.map((c) => (c.id === convId ? { ...c, title: clean } : c));
      writeLocalConvs(userStorageKey, next);
      return next;
    });
    if (firebaseUser?.emailVerified) {
      await renameConversationInFirestore(firebaseUser.uid, convId, clean).catch(() => {});
    }
  };

  const handleDeleteConversation = async (convId: string) => {
    if (!userStorageKey) return;
    setConversations((prev) => {
      const next = prev.filter((c) => c.id !== convId);
      writeLocalConvs(userStorageKey, next);
      return next;
    });
    try {
      localStorage.removeItem(getLocalMsgsKey(userStorageKey, convId));
    } catch {
      // ignore
    }
    if (convId === activeChatConvId) {
      handleStartNewConversation('chat');
    } else if (convId === activeImageConvId) {
      handleStartNewConversation('image');
    }
    if (firebaseUser?.emailVerified) {
      await deleteConversationInFirestore(firebaseUser.uid, convId).catch(() => {});
    }
  };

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

    const targetMode = mode;
    const setTargetError = targetMode === 'image' ? setImageErrorState : setChatErrorState;
    const setTargetFiles = targetMode === 'image' ? setPendingImageFiles : setPendingChatFiles;

    setTargetError(null);
    setTargetFiles((prev) => {
      const next = [...prev];
      for (const file of incoming) {
        if (next.length >= MAX_CHAT_FILES) {
          setTargetError({
            message: `Tối đa ${MAX_CHAT_FILES} tệp đính kèm trong mỗi lượt gửi.`,
          });
          break;
        }
        if (file.size > MAX_CHAT_FILE_BYTES) {
          setTargetError({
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
    if (mode === 'image') {
      setPendingImageFiles((prev) => prev.filter((item) => item.id !== id));
    } else {
      setPendingChatFiles((prev) => prev.filter((item) => item.id !== id));
    }
  };

  const runImageGeneration = async (
    rawPrompt: string,
    imageModelOverride?: ImageModelId,
    redirectNotice?: string
  ) => {
    const filesToSend = redirectNotice ? [] : [...pendingImageFiles];
    const cleanPrompt = resolveImageGenerationPrompt(
      rawPrompt,
      filesToSend.map((f) => f.name)
    );
    if (!user || imageSending) return;
    if (!cleanPrompt && filesToSend.length === 0) return;
    if (imageQuota.remaining <= 0) {
      setImageInput(rawPrompt.trim());
      notify({
        kind: 'warning',
        title: 'Hết lượt tạo ảnh hôm nay',
        message: `Bạn đã dùng hết ${DAILY_IMAGE_LIMIT}/${DAILY_IMAGE_LIMIT} lượt Tạo ảnh AI hôm nay.`,
      });
      return;
    }

    const imageModelToUse = imageModelOverride ?? selectedImageModel;
    const convId = activeImageConvId;
    setImageErrorState(null);
    setImageInput('');
    if (filesToSend.length > 0) {
      setPendingImageFiles([]);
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
      id: `img_u_${Date.now()}`,
      role: 'user',
      mode: 'image',
      content: rawPrompt.trim() || cleanPrompt,
      attachments: attachmentsPreview.length > 0 ? attachmentsPreview : undefined,
      createdAt: new Date().toISOString(),
    };
    const afterUser = [...imageMessages, userMsg];
    setImageMessages(afterUser);
    setImageSending(true);
    void persistMessage(convId, 'image', imageModelToUse, cleanPrompt, userMsg, afterUser);

    try {
      let res: {
        imageUrl: string;
        prompt: string;
        modelUsed?: string;
        switchedNotice?: string;
        quota?: ChatQuotaInfo;
        imageQuota: ChatQuotaInfo;
      };

      if (filesToSend.length > 0) {
        const formData = new FormData();
        formData.append('prompt', rawPrompt.trim());
        formData.append('model', imageModelToUse);
        for (const item of filesToSend) {
          formData.append('files', item.file, item.name);
        }
        res = await apiFetch('/api/chat/image', {
          method: 'POST',
          body: formData,
        });
      } else {
        res = await apiFetch('/api/chat/image', {
          method: 'POST',
          body: JSON.stringify({ prompt: cleanPrompt, model: imageModelToUse }),
        });
      }

      if (res.quota) setQuota(res.quota);
      setImageQuota(res.imageQuota);

      const combinedNotice = [redirectNotice, res.switchedNotice]
        .filter((s): s is string => Boolean(s && s.trim()))
        .join(' · ');

      const aiMsg: ChatMessage = {
        id: `img_a_${Date.now()}`,
        role: 'assistant',
        mode: 'image',
        content: `Đã tạo hình ảnh theo mô tả: **${res.prompt}**`,
        imageUrl: res.imageUrl,
        promptUsed: res.prompt,
        modelUsed: res.modelUsed || 'Tạo ảnh AI',
        switchedNotice: combinedNotice || undefined,
        createdAt: new Date().toISOString(),
      };
      const afterAi = [...afterUser, aiMsg];
      setImageMessages(afterAi);
      void persistMessage(convId, 'image', res.modelUsed || imageModelToUse, cleanPrompt, aiMsg, afterAi);

      if (firebaseUser?.emailVerified) {
        void saveGeneratedImageToFirestore(firebaseUser.uid, {
          id: aiMsg.id,
          prompt: res.prompt,
          modelUsed: res.modelUsed || 'Tạo ảnh AI',
          imageUrl: res.imageUrl,
          attachmentNames: filesToSend.map((f) => f.name),
          dateKey: getTodayDateKey(),
        }).catch(() => {});
        void syncDailyQuotaToFirestore(firebaseUser.uid, getTodayDateKey(), {
          chatUsed: (res.quota || quota).used,
          imageUsed: res.imageQuota.used,
          videoUsed: videoQuota.used,
        }).catch(() => {});
      }

      notify({
        kind: 'success',
        title: 'Đã tạo ảnh AI thành công',
        message: `Sử dụng ${res.modelUsed || 'Tạo ảnh AI'} · Còn lại ${res.imageQuota.remaining}/${res.imageQuota.limit} lượt hôm nay.`,
      });
    } catch (err) {
      const payload = (
        err as Error & { payload?: { imageQuota?: ChatQuotaInfo; canSwitchModel?: boolean } }
      ).payload;
      if (payload?.imageQuota) {
        setImageQuota(payload.imageQuota);
      }
      const errMsg =
        err instanceof Error ? err.message : 'Có lỗi xảy ra khi tạo hình ảnh.';
      setImageErrorState({
        message: errMsg,
        canSwitchModel: payload?.canSwitchModel ?? true,
      });
      notify({
        kind: 'error',
        title: 'Không tạo được hình ảnh',
        message: errMsg,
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

    const filesToSend = [...pendingChatFiles];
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
    const convId = activeChatConvId;
    setChatErrorState(null);
    setChatInput('');
    if (filesToSend.length > 0) {
      setPendingChatFiles([]);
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
      id: `chat_u_${Date.now()}`,
      role: 'user',
      mode: 'chat',
      content: clean,
      attachments: attachmentsPreview.length > 0 ? attachmentsPreview : undefined,
      createdAt: new Date().toISOString(),
    };
    const afterUser = [...chatMessages, userMsg];
    setChatMessages(afterUser);
    setChatSending(true);
    void persistMessage(
      convId,
      'chat',
      modelToUse,
      clean || filesToSend[0]?.name || 'Đính kèm đa phương tiện',
      userMsg,
      afterUser
    );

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
        id: `chat_a_${Date.now()}`,
        role: 'assistant',
        mode: 'chat',
        content: res.reply,
        modelUsed: res.modelUsed,
        switchedNotice: res.switchedNotice,
        createdAt: new Date().toISOString(),
      };
      const afterAi = [...afterUser, aiMsg];
      setChatMessages(afterAi);
      void persistMessage(
        convId,
        'chat',
        res.modelUsed || modelToUse,
        clean || filesToSend[0]?.name || 'Chat AI',
        aiMsg,
        afterAi
      );

      if (firebaseUser?.emailVerified) {
        void syncDailyQuotaToFirestore(firebaseUser.uid, getTodayDateKey(), {
          chatUsed: res.quota.used,
          imageUsed: (res.imageQuota || imageQuota).used,
          videoUsed: videoQuota.used,
        }).catch(() => {});
      }
    } catch (err) {
      const payload = (
        err as Error & {
          payload?: { quota?: ChatQuotaInfo; canSwitchModel?: boolean };
        }
      ).payload;
      if (payload?.quota) {
        setQuota(payload.quota);
      }
      const errMsg =
        err instanceof Error ? err.message : 'Có lỗi xảy ra khi xử lý yêu cầu.';
      setChatErrorState({
        message: errMsg,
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

  const handleResendVerification = async () => {
    setSendingVerify(true);
    try {
      await resendVerificationEmail();
      notify({
        kind: 'success',
        title: 'Đã gửi lại email xác minh',
        message: 'Hãy mở liên kết trong hộp thư rồi tải lại trang để bật đồng bộ Firestore.',
      });
    } catch (err) {
      notify({
        kind: 'error',
        title: 'Không gửi được email xác minh',
        message: err instanceof Error ? err.message : 'Vui lòng thử lại sau.',
      });
    } finally {
      setSendingVerify(false);
    }
  };

  const canSend =
    !isLocked &&
    (activeInput.trim().length > 0 || activePendingFiles.length > 0);

  return (
    <main className="mx-auto flex h-[calc(100vh-4rem)] min-h-[600px] max-w-[1260px] flex-col px-4 py-4 sm:px-6 sm:py-5">
      {/* Top Chat Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-[#0d0d16] p-4 sm:p-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase text-fuchsia-300">
            <Sparkles className="h-3.5 w-3.5" />
            <span>AiNawyin Chat AI · 2.0</span>
          </div>
          <h1 className="mt-1 text-xl font-bold text-white sm:text-2xl">
            {mode === 'image'
              ? 'Tạo ảnh AI & Đính kèm tham chiếu'
              : 'Trò chuyện AI & Đính kèm đa phương tiện'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Quick Mode Switcher */}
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

          {/* Shortcut to Video AI Studio */}
          <button
            type="button"
            onClick={() => onNavigate('/tao-video-ai')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-purple-500/35 bg-purple-500/15 px-3 py-1.5 text-xs font-semibold text-purple-200 transition hover:bg-purple-500/25"
          >
            <Video className="h-3.5 w-3.5" />
            <span>Tạo video AI</span>
          </button>

          {/* Model Selector */}
          {mode === 'chat' ? (
            <div className="flex items-center gap-1.5 rounded-xl border border-white/10 bg-black/50 px-2.5 py-1.5">
              <Cpu className="h-3.5 w-3.5 shrink-0 text-fuchsia-300" />
              <select
                aria-label="Chọn model AI"
                data-testid="chat-model-select"
                value={selectedModel}
                onChange={(e) => handleSwitchModel(e.target.value as ChatModelId)}
                className="max-w-[230px] bg-transparent text-xs font-medium text-slate-100 outline-none"
              >
                {groupOptionsByProvider(CHAT_MODEL_OPTIONS).map((group) =>
                  group.provider === 'Tự động' ? (
                    group.items.map((opt) => (
                      <option key={opt.id} value={opt.id} className="bg-[#0d0d16] text-white">
                        {opt.label}
                      </option>
                    ))
                  ) : (
                    <optgroup
                      key={group.provider}
                      label={`${group.provider} (${group.items.length})`}
                      className="bg-[#0d0d16] text-slate-300"
                    >
                      {group.items.map((opt) => (
                        <option key={opt.id} value={opt.id} className="bg-[#0d0d16] text-white">
                          {opt.label}
                        </option>
                      ))}
                    </optgroup>
                  )
                )}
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
                className="max-w-[230px] bg-transparent text-xs font-medium text-slate-100 outline-none"
              >
                {groupOptionsByProvider(IMAGE_MODEL_OPTIONS).map((group) =>
                  group.provider === 'Tự động' ? (
                    group.items.map((opt) => (
                      <option key={opt.id} value={opt.id} className="bg-[#0d0d16] text-white">
                        {opt.label}
                      </option>
                    ))
                  ) : (
                    <optgroup
                      key={group.provider}
                      label={`${group.provider} (${group.items.length})`}
                      className="bg-[#0d0d16] text-slate-300"
                    >
                      {group.items.map((opt) => (
                        <option key={opt.id} value={opt.id} className="bg-[#0d0d16] text-white">
                          {opt.label}
                        </option>
                      ))}
                    </optgroup>
                  )
                )}
              </select>
            </div>
          )}

          {/* History Toggle Button */}
          {user && (
            <button
              type="button"
              data-testid="toggle-history-btn"
              onClick={() => setShowHistoryDrawer((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
            >
              <History className="h-3.5 w-3.5 text-cyan-300" />
              <span>Lịch sử ({conversations.length})</span>
            </button>
          )}
        </div>
      </div>

      {/* Email verification nudge for Firebase Email/Password signups */}
      {firebaseUser && !firebaseUser.emailVerified && (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-2 text-xs text-sky-200">
          <div className="flex items-center gap-2">
            <MailCheck className="h-4 w-4 shrink-0 text-sky-300" />
            <span>
              Tài khoản đang lưu lịch sử cục bộ. Xác minh email <strong>{firebaseUser.email}</strong> để đồng bộ Cloud Firestore đa thiết bị.
            </span>
          </div>
          <button
            type="button"
            disabled={sendingVerify}
            onClick={() => void handleResendVerification()}
            className="rounded-lg border border-sky-400/40 bg-sky-500/20 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-sky-500/30 disabled:opacity-50"
          >
            {sendingVerify ? 'Đang gửi...' : 'Gửi lại email xác minh'}
          </button>
        </div>
      )}

      {/* Workspace Split: History Sidebar + Main Thread */}
      <div className="mt-3 flex min-h-0 flex-1 gap-3">
        {/* Conversation History Sidebar */}
        {user && (
          <aside
            className={`${
              showHistoryDrawer
                ? 'fixed inset-y-16 left-0 z-40 flex w-72 shadow-2xl lg:static lg:z-auto lg:w-64'
                : 'hidden lg:flex lg:w-64'
            } flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0b0b13]`}
          >
            <div className="flex items-center justify-between border-b border-white/10 p-3">
              <span className="text-xs font-bold text-white">Cuộc trò chuyện đã lưu</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleStartNewConversation(mode)}
                  title="Tạo cuộc trò chuyện mới"
                  className="inline-flex items-center gap-1 rounded-lg bg-fuchsia-500/20 px-2 py-1 text-[11px] font-semibold text-fuchsia-200 hover:bg-fuchsia-500/30"
                >
                  <Plus className="h-3 w-3" />
                  <span>Mới</span>
                </button>
                {showHistoryDrawer && (
                  <button
                    type="button"
                    onClick={() => setShowHistoryDrawer(false)}
                    className="rounded-lg p-1 text-slate-400 hover:text-white lg:hidden"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>

            <div className="flex-1 space-y-1.5 overflow-y-auto p-2">
              {loadingHistory && conversations.length === 0 ? (
                <p className="p-3 text-center text-[11px] text-slate-400">
                  Đang đồng bộ lịch sử...
                </p>
              ) : conversations.length === 0 ? (
                <p className="p-4 text-center text-[11px] text-slate-500">
                  Chưa có cuộc trò chuyện nào được lưu. Tin nhắn của bạn sẽ tự động lưu tại đây.
                </p>
              ) : (
                conversations.map((conv) => {
                  const isActive = conv.id === activeConvId;
                  return (
                    <div
                      key={conv.id}
                      className={`group rounded-xl border p-2.5 text-xs transition ${
                        isActive
                          ? 'border-fuchsia-500/45 bg-fuchsia-500/15'
                          : 'border-white/5 bg-white/[0.02] hover:border-white/15 hover:bg-white/[0.05]'
                      }`}
                    >
                      {renamingConvId === conv.id ? (
                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            void handleRenameConversation(conv.id);
                          }}
                          className="flex items-center gap-1"
                        >
                          <input
                            type="text"
                            autoFocus
                            value={renameText}
                            onChange={(e) => setRenameText(e.target.value)}
                            className="w-full rounded-lg border border-white/20 bg-black/60 px-2 py-1 text-[11px] text-white outline-none"
                          />
                          <button
                            type="submit"
                            className="rounded bg-emerald-500/20 p-1 text-emerald-300"
                          >
                            <Check className="h-3 w-3" />
                          </button>
                        </form>
                      ) : (
                        <div className="flex items-start justify-between gap-1.5">
                          <button
                            type="button"
                            onClick={() => void handleOpenConversation(conv)}
                            className="min-w-0 flex-1 text-left"
                          >
                            <div className="flex items-center gap-1.5">
                              {conv.mode === 'image' ? (
                                <ImageIcon className="h-3 w-3 shrink-0 text-cyan-300" />
                              ) : (
                                <MessageSquare className="h-3 w-3 shrink-0 text-fuchsia-300" />
                              )}
                              <p className="truncate font-semibold text-white">{conv.title}</p>
                            </div>
                            <p className="mt-1 truncate text-[10px] text-slate-400">
                              {conv.lastMessagePreview || `${conv.messageCount} tin nhắn`}
                            </p>
                          </button>
                          <div className="flex shrink-0 items-center gap-0.5 opacity-80 group-hover:opacity-100">
                            <button
                              type="button"
                              aria-label="Đổi tên cuộc trò chuyện"
                              onClick={() => {
                                setRenamingConvId(conv.id);
                                setRenameText(conv.title);
                              }}
                              className="rounded p-1 text-slate-400 hover:bg-white/10 hover:text-white"
                            >
                              <Edit3 className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              aria-label="Xóa cuộc trò chuyện"
                              onClick={() => void handleDeleteConversation(conv.id)}
                              className="rounded p-1 text-slate-400 hover:bg-rose-500/20 hover:text-rose-300"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </aside>
        )}

        {/* Main Chat Container */}
        <div
          onDragOver={(e) => {
            if (!isLocked) {
              e.preventDefault();
              setIsDragging(true);
            }
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            if (!isLocked) {
              e.preventDefault();
              setIsDragging(false);
              if (e.dataTransfer.files?.length) {
                addFiles(e.dataTransfer.files);
              }
            }
          }}
          className={`relative flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border transition ${
            isDragging
              ? mode === 'image'
                ? 'border-cyan-400 bg-[#0d1924]'
                : 'border-fuchsia-400 bg-[#121022]'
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
                      Mỗi tài khoản có {DAILY_CHAT_LIMIT} lượt Trò chuyện AI, {DAILY_IMAGE_LIMIT} lượt Tạo ảnh AI và lưu lịch sử đồng bộ qua Cloud Firestore.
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

          {/* Daily Limit Reached Banner */}
          {user && isExhausted && (
            <div className="border-b border-rose-500/35 bg-rose-500/10 p-4 text-center text-xs font-medium text-rose-200">
              {mode === 'image'
                ? `Bạn đã sử dụng hết ${DAILY_IMAGE_LIMIT}/${DAILY_IMAGE_LIMIT} lượt Tạo ảnh AI hôm nay. Bạn vẫn có thể dùng mục Trò chuyện AI (${quota.remaining}/${quota.limit} lượt còn lại)!`
                : `Bạn đã sử dụng hết ${DAILY_CHAT_LIMIT}/${DAILY_CHAT_LIMIT} lượt Trò chuyện AI hôm nay. Bạn vẫn có thể dùng mục Tạo ảnh AI (${imageQuota.remaining}/${imageQuota.limit} lượt còn lại)!`}
            </div>
          )}

          {/* Active Section Messages Feed */}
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
                    ? 'Nhập mô tả hoặc đính kèm nhiều ảnh, video, tài liệu tham chiếu để AI tạo ảnh và tự động chuyển đổi API dự phòng.'
                    : 'Gửi câu hỏi, đính kèm ảnh, video hoặc PDF/code. Lịch sử cuộc trò chuyện tự động lưu theo tài khoản.'}
                </p>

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
                      ? 'Đang tạo hình ảnh từ mô tả và tệp tham chiếu...'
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
                      onClick={() => handleSwitchModel('pollinations:openai/gpt-5.4-nano')}
                      className="rounded-lg border border-sky-400/40 bg-sky-500/20 px-3 py-1.5 text-[11px] font-semibold text-sky-200 transition hover:bg-sky-500/30"
                    >
                      Chuyển sang Pollinations · GPT-5.4 Nano
                    </button>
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
                      onClick={() => handleSwitchImageModel('pollinations:black-forest-labs/flux.1-schnell')}
                      className="rounded-lg border border-sky-400/40 bg-sky-500/20 px-3 py-1.5 text-[11px] font-semibold text-sky-200 transition hover:bg-sky-500/30"
                    >
                      Chuyển sang Pollinations · FLUX.1-schnell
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
            {activePendingFiles.length > 0 && (
              <div className="mb-3 flex flex-wrap gap-2">
                {activePendingFiles.map((att) => (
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
                    ) : att.kind === 'video' && att.previewUrl ? (
                      <video
                        src={att.previewUrl}
                        muted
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
              <input
                ref={fileInputRef}
                type="file"
                multiple
                data-testid={mode === 'image' ? 'image-file-input' : 'chat-file-input'}
                accept="image/*,video/*,.pdf,.txt,.md,.csv,.json,.js,.ts,.tsx,.jsx,.py,.html,.css,.xml,.yaml,.yml,.sql,.log,.sh"
                onChange={(e) => {
                  if (e.target.files) addFiles(e.target.files);
                  e.target.value = '';
                }}
                className="hidden"
              />
              <button
                type="button"
                data-testid={mode === 'image' ? 'image-attach-btn' : 'chat-attach-btn'}
                disabled={isLocked || activePendingFiles.length >= MAX_CHAT_FILES}
                onClick={() => fileInputRef.current?.click()}
                title="Đính kèm ảnh, video hoặc tệp (tối đa 5 tệp, 40MB/tệp)"
                aria-label="Đính kèm ảnh, video hoặc tệp"
                className="inline-flex h-[46px] shrink-0 items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 text-xs font-medium text-slate-200 transition hover:bg-white/10 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Paperclip
                  className={`h-4 w-4 ${mode === 'image' ? 'text-cyan-300' : 'text-fuchsia-300'}`}
                />
                <span className="hidden sm:inline">Đính kèm</span>
              </button>

              <textarea
                rows={2}
                value={activeInput}
                disabled={isLocked}
                onChange={(e) => setActiveInput(e.target.value)}
                onPaste={(e) => {
                  if (!isLocked && e.clipboardData?.files?.length) {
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
                        ? 'Nhập mô tả hoặc kéo thả / đính kèm ảnh, video, tệp tham chiếu để tạo ảnh...'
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
                  ? 'Hỗ trợ ảnh, video, PDF, tệp code/text · Tự động chuyển API tạo ảnh dự phòng'
                  : 'Hỗ trợ ảnh, video, PDF, tệp code/text · Tự động lưu lịch sử theo tài khoản'}
              </span>
              <span>
                Chat: {DAILY_CHAT_LIMIT}/ngày · Ảnh: {DAILY_IMAGE_LIMIT}/ngày · Video: 5/ngày
              </span>
            </div>
          </form>
        </div>
      </div>
    </main>
  );
};
