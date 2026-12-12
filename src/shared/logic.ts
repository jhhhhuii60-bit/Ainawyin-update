import type {
  AIModelItem,
  ChatModelId,
  ChatQuotaInfo,
  FreeTierStatus,
  ImageModelId,
  ModelCategory,
  TierBadge,
  ToolCategoryId,
  ToolFilterKey,
  ToolItem,
  ToolSortKey,
  VideoAspectRatio,
  VideoModelId,
} from './types.ts';

import {
  buildBansosChatOptions,
  buildNumesChatOptions,
  buildPollinationsChatOptions,
  buildPollinationsImageOptions,
  buildXplChatOptions,
  buildXplImageOptions,
  buildXplVideoOptions,
} from './providerCatalog.ts';
import {
  buildAimlChatOptions,
  buildAimlImageOptions,
  buildAimlVideoOptions,
  buildAnyModelChatOptions,
  buildAnyModelImageOptions,
  buildAnyModelVideoOptions,
  buildFreeModelChatOptions,
  buildFreeModelImageOptions,
  buildLlmFluxChatOptions,
} from './extraProvidersCatalog.ts';

export const APP_VERSION = '2.0';

export type ChatProviderName =
  | 'Tự động'
  | 'Gemini'
  | 'Groq'
  | 'OpenRouter'
  | 'Pollinations'
  | 'AnyModel'
  | 'FreeModel'
  | 'Bansos AI'
  | 'Numes AI'
  | 'LLMFlux'
  | 'Experiential Labs'
  | 'AIML API';

export interface ChatModelOption {
  id: ChatModelId;
  label: string;
  shortLabel: string;
  provider: ChatProviderName;
  supportsMultimodal: boolean;
  supportsImages: boolean;
}

export const CHAT_MODEL_OPTIONS: ChatModelOption[] = [
  {
    id: 'auto',
    label: 'Tự động (Gemini → Pollinations → AnyModel → FreeModel → Bansos → Numes → LLMFlux → Groq → OpenRouter)',
    shortLabel: 'Tự động',
    provider: 'Tự động',
    supportsMultimodal: true,
    supportsImages: true,
  },
  {
    id: 'gemini-4-hydrogen',
    label: 'Gemini 4 Hydrogen (Ảnh, Video, File)',
    shortLabel: 'Gemini 4 Hydrogen',
    provider: 'Gemini',
    supportsMultimodal: true,
    supportsImages: true,
  },
  {
    id: 'gemini-3.1-flash-lite',
    label: 'Gemini 3.1 Flash Lite (Nhẹ, đa phương tiện)',
    shortLabel: 'Gemini 3.1 Flash Lite',
    provider: 'Gemini',
    supportsMultimodal: true,
    supportsImages: true,
  },
  {
    id: 'groq:qwen/qwen3.8-27b',
    label: 'Groq · Qwen 3.8 27B (Ảnh & Chat nhanh)',
    shortLabel: 'Groq Qwen 3.8 27B',
    provider: 'Groq',
    supportsMultimodal: false,
    supportsImages: true,
  },
  {
    id: 'groq:openai/gpt-oss-120b',
    label: 'Groq · GPT OSS 120B (Chat & Code mạnh)',
    shortLabel: 'Groq GPT OSS 120B',
    provider: 'Groq',
    supportsMultimodal: false,
    supportsImages: false,
  },
  {
    id: 'openrouter:meta/muse-ember-1.1:free',
    label: 'OpenRouter · Muse Ember 1.1 (Ảnh, Video, File)',
    shortLabel: 'OpenRouter Muse Ember',
    provider: 'OpenRouter',
    supportsMultimodal: true,
    supportsImages: true,
  },
  {
    id: 'openrouter:nvidia/nemotron-3.5-super-vl:free',
    label: 'OpenRouter · Nemotron 3.5 VL (Ảnh, Video)',
    shortLabel: 'OpenRouter Nemotron VL',
    provider: 'OpenRouter',
    supportsMultimodal: true,
    supportsImages: true,
  },
  {
    id: 'openrouter:openrouter/free',
    label: 'OpenRouter · Free Auto Router (Miễn phí)',
    shortLabel: 'OpenRouter Free',
    provider: 'OpenRouter',
    supportsMultimodal: false,
    supportsImages: true,
  },
  ...buildPollinationsChatOptions(),
  ...buildAnyModelChatOptions(),
  ...buildFreeModelChatOptions(),
  ...buildBansosChatOptions(),
  ...buildNumesChatOptions(),
  ...buildLlmFluxChatOptions(),
  ...buildXplChatOptions(),
  ...buildAimlChatOptions(),
];

export type ImageProviderName =
  | 'Tự động'
  | 'Pollinations'
  | 'AnyModel'
  | 'HuggingFace'
  | 'OpenRouter'
  | 'FreeModel'
  | 'Experiential Labs'
  | 'DeepAI'
  | 'Groq'
  | 'AIML API';

export interface ImageModelOption {
  id: ImageModelId;
  label: string;
  shortLabel: string;
  provider: ImageProviderName;
}

export const IMAGE_MODEL_OPTIONS: ImageModelOption[] = [
  {
    id: 'auto',
    label: 'Tự động (Pollinations → AnyModel FLUX/Seedream → HF → OpenRouter → FreeModel → XPL → AI SVG)',
    shortLabel: 'Tự động',
    provider: 'Tự động',
  },
  ...buildPollinationsImageOptions(),
  ...buildAnyModelImageOptions(),
  {
    id: 'hf:black-forest-labs/FLUX.1-schnell',
    label: 'Hugging Face · FLUX.1-schnell (Tạo ảnh raster)',
    shortLabel: 'HF FLUX.1-schnell',
    provider: 'HuggingFace',
  },
  {
    id: 'openrouter:google/gemini-3.1-flash-lite-image',
    label: 'OpenRouter · Gemini 3.1 Flash Lite Image',
    shortLabel: 'OR Gemini 3.1 Image',
    provider: 'OpenRouter',
  },
  {
    id: 'openrouter:google/gemini-2.5-flash-image',
    label: 'OpenRouter · Gemini 2.5 Flash Image',
    shortLabel: 'OR Gemini 2.5 Image',
    provider: 'OpenRouter',
  },
  {
    id: 'openrouter:google/gemini-nano-banana-3',
    label: 'OpenRouter · Nano Banana 3',
    shortLabel: 'OR Nano Banana 3',
    provider: 'OpenRouter',
  },
  {
    id: 'openrouter:openai/gpt-5-image',
    label: 'OpenRouter · GPT-5 Image',
    shortLabel: 'OR GPT-5 Image',
    provider: 'OpenRouter',
  },
  ...buildFreeModelImageOptions(),
  ...buildXplImageOptions(),
  {
    id: 'deepai:text2img',
    label: 'DeepAI · Text2Img',
    shortLabel: 'DeepAI',
    provider: 'DeepAI',
  },
  {
    id: 'groq:openai/gpt-oss-120b-svg',
    label: 'Groq · GPT OSS 120B (Vẽ SVG AI miễn phí)',
    shortLabel: 'Groq SVG AI',
    provider: 'Groq',
  },
  {
    id: 'openrouter:free-svg',
    label: 'OpenRouter · Free Chat (Vẽ SVG AI miễn phí)',
    shortLabel: 'OpenRouter SVG AI',
    provider: 'OpenRouter',
  },
  ...buildAimlImageOptions(),
];

export type VideoProviderName =
  | 'Tự động'
  | 'AnyModel'
  | 'HuggingFace'
  | 'LTX'
  | 'Gemini'
  | 'Experiential Labs'
  | 'AIML API';

export interface VideoModelOption {
  id: VideoModelId;
  label: string;
  provider: VideoProviderName;
  supportsReferenceImage: boolean;
}

export const VIDEO_MODEL_OPTIONS: VideoModelOption[] = [
  {
    id: 'auto',
    label: 'Tự động (AnyModel Grok Video → Hugging Face → Experiential Labs → LTX → Gemini Veo)',
    provider: 'Tự động',
    supportsReferenceImage: true,
  },
  ...buildAnyModelVideoOptions(),
  ...buildXplVideoOptions(),
  {
    id: 'hf:Wan-AI/Wan2.2-TI2V-5B',
    label: 'Hugging Face · Wan 2.2 TI2V 5B (Text & Image to Video)',
    provider: 'HuggingFace',
    supportsReferenceImage: true,
  },
  {
    id: 'hf:Wan-AI/Wan2.2-T2V-A14B',
    label: 'Hugging Face · Wan 2.2 T2V A14B',
    provider: 'HuggingFace',
    supportsReferenceImage: false,
  },
  {
    id: 'hf:Wan-AI/Wan2.1-T2V-1.3B',
    label: 'Hugging Face · Wan 2.1 T2V 1.3B (Nhẹ)',
    provider: 'HuggingFace',
    supportsReferenceImage: false,
  },
  {
    id: 'ltx:ltx-2-3-fast',
    label: 'Lightricks · LTX-2.3 Fast (480p · 5 giây)',
    provider: 'LTX',
    supportsReferenceImage: true,
  },
  {
    id: 'hf:tencent/HunyuanVideo',
    label: 'Hugging Face · Tencent HunyuanVideo',
    provider: 'HuggingFace',
    supportsReferenceImage: false,
  },
  {
    id: 'gemini:veo',
    label: 'Gemini · Veo Video API',
    provider: 'Gemini',
    supportsReferenceImage: true,
  },
  ...buildAimlVideoOptions(),
];

export const VIDEO_ASPECT_RATIOS: Array<{
  value: VideoAspectRatio;
  label: string;
  dimensions480p: { width: number; height: number };
}> = [
  { value: '16:9', label: '16:9 Ngang', dimensions480p: { width: 854, height: 480 } },
  { value: '9:16', label: '9:16 Dọc', dimensions480p: { width: 480, height: 854 } },
  { value: '1:1', label: '1:1 Vuông', dimensions480p: { width: 480, height: 480 } },
];

export const VIDEO_FIXED_DURATION_SECONDS = 5 as const;
export const VIDEO_FIXED_RESOLUTION = '480p' as const;
export const DAILY_VIDEO_LIMIT = 5;
export const VIDEO_QUOTA_EXHAUSTED_MESSAGE =
  'Bạn đã sử dụng hết 5 lượt tạo video hôm nay. Vui lòng quay lại vào ngày mai.';

export function groupOptionsByProvider<T extends { provider: string }>(
  options: T[]
): Array<{ provider: string; items: T[] }> {
  const order: string[] = [];
  const buckets = new Map<string, T[]>();
  for (const opt of options) {
    let list = buckets.get(opt.provider);
    if (!list) {
      list = [];
      buckets.set(opt.provider, list);
      order.push(opt.provider);
    }
    list.push(opt);
  }
  return order.map((provider) => ({
    provider,
    items: buckets.get(provider) ?? [],
  }));
}

const TEXT_EXTENSIONS = new Set([
  'txt',
  'md',
  'markdown',
  'csv',
  'tsv',
  'json',
  'js',
  'jsx',
  'ts',
  'tsx',
  'py',
  'html',
  'htm',
  'css',
  'scss',
  'xml',
  'yaml',
  'yml',
  'sql',
  'log',
  'sh',
  'bash',
  'env',
  'java',
  'c',
  'cpp',
  'go',
  'rs',
  'php',
]);

export function classifyAttachmentKind(
  mimeType: string,
  fileName: string
): 'image' | 'video' | 'file' {
  const mime = (mimeType || '').toLowerCase();
  const ext = (fileName.split('.').pop() || '').toLowerCase();
  if (mime.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp', 'gif', 'bmp', 'svg'].includes(ext)) {
    return 'image';
  }
  if (mime.startsWith('video/') || ['mp4', 'webm', 'mov', 'mkv', 'avi', 'm4v'].includes(ext)) {
    return 'video';
  }
  return 'file';
}

export function isTextLikeFile(mimeType: string, fileName: string): boolean {
  const mime = (mimeType || '').toLowerCase();
  const ext = (fileName.split('.').pop() || '').toLowerCase();
  if (mime.startsWith('text/')) return true;
  if (
    mime === 'application/json' ||
    mime === 'application/javascript' ||
    mime === 'application/typescript' ||
    mime === 'application/xml' ||
    mime === 'application/x-yaml'
  ) {
    return true;
  }
  return TEXT_EXTENSIONS.has(ext);
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const DAILY_CHAT_LIMIT = 25;
export const DAILY_IMAGE_LIMIT = 10;

export function getTodayDateKey(now: Date = new Date()): string {
  // Use UTC+7 (Vietnam time) for predictable daily quota resets at 00:00 UTC+7
  const vnMs = now.getTime() + 7 * 60 * 60 * 1000;
  const vnDate = new Date(vnMs);
  const year = vnDate.getUTCFullYear();
  const month = String(vnDate.getUTCMonth() + 1).padStart(2, '0');
  const day = String(vnDate.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getTimeUntilNextResetUtc7(now: Date = new Date()): {
  hours: number;
  minutes: number;
  nextResetIso: string;
} {
  const offsetMs = 7 * 60 * 60 * 1000;
  const vnNowMs = now.getTime() + offsetMs;
  const vnNow = new Date(vnNowMs);
  const nextMidnightVnMs = Date.UTC(
    vnNow.getUTCFullYear(),
    vnNow.getUTCMonth(),
    vnNow.getUTCDate() + 1,
    0,
    0,
    0
  );
  const remainingMs = Math.max(0, nextMidnightVnMs - vnNowMs);
  const totalMinutes = Math.ceil(remainingMs / 60000);
  return {
    hours: Math.floor(totalMinutes / 60),
    minutes: totalMinutes % 60,
    nextResetIso: new Date(nextMidnightVnMs - offsetMs).toISOString(),
  };
}

export function normalizeVideoAspectRatio(value: unknown): VideoAspectRatio {
  if (value === '9:16' || value === '1:1' || value === '16:9') {
    return value;
  }
  return '16:9';
}

export function computeDailyQuota(
  usageByDate: Record<string, number> | undefined,
  dateKey: string = getTodayDateKey(),
  limit: number = DAILY_CHAT_LIMIT
): ChatQuotaInfo {
  const rawUsed = usageByDate?.[dateKey] ?? 0;
  const used = Math.max(0, Math.min(limit, Math.floor(rawUsed)));
  return {
    limit,
    used,
    remaining: Math.max(0, limit - used),
    date: dateKey,
  };
}

const IMAGE_META_EXCLUSION_RE =
  /(?<![\p{L}\p{N}])(viết\s+prompt|gợi\s+ý|công\s+cụ|website|trang\s+web|so\s+sánh|tổng\s+hợp|danh\s+sách|cách\s+tạo|hướng\s+dẫn|phân\s+tích|nhận\s+diện|mô\s+tả\s+ảnh|đây\s+là\s+ảnh|ảnh\s+này|bức\s+ảnh\s+này|top\s+\d+|prompt\s+tạo)(?![\p{L}\p{N}])/iu;

const IMAGE_COMMAND_PREFIX_RE =
  /^(?:hãy\s+|làm\s+ơn\s+|giúp\s+(?:mình|tôi)\s+|cho\s+(?:mình|tôi)\s+|muốn\s+|cần\s+|mình\s+muốn\s+|tôi\s+muốn\s+)*(?:tạo\s+(?:ra\s+)?(?:một\s+|bức\s+|tấm\s+)?(?:hình\s+ảnh|hình|ảnh)|vẽ\s+(?:ra\s+|giúp\s+(?:mình|tôi)\s+|cho\s+(?:mình|tôi)\s+|tặng\s+)?(?:một\s+|bức\s+|tấm\s+)?(?:hình\s+ảnh|hình|ảnh|tranh)?|sinh\s+(?:ra\s+)?(?:hình\s+ảnh|ảnh)|generate\s+(?:an?\s+)?(?:image|picture|photo|illustration|art)(?:\s+of)?|create\s+(?:an?\s+)?(?:image|picture|photo|illustration|art)(?:\s+of)?|draw\s+(?:me\s+)?(?:an?\s+)?(?:image|picture|illustration)?(?:\s+of)?)\s*[:,-]?\s*(.+)$/i;

const IMAGE_INLINE_VERB_RE =
  /(?:^|\s)(?:tạo\s+(?:cho\s+(?:mình|tôi)\s+)?(?:hình\s+ảnh|ảnh)|vẽ\s+(?:cho\s+(?:mình|tôi)\s+)?(?:hình\s+ảnh|ảnh|tranh)|tạo\s+hình\s+ảnh|vẽ\s+ảnh|generate\s+(?:an?\s+)?image|create\s+(?:an?\s+)?image|draw\s+(?:an?\s+)?image)\s+(.+)$/i;

export function detectImageIntent(prompt: string): {
  isImageRequest: boolean;
  extractedPrompt: string;
} {
  const clean = prompt.trim();
  if (!clean) {
    return { isImageRequest: false, extractedPrompt: '' };
  }

  if (IMAGE_META_EXCLUSION_RE.test(clean)) {
    return { isImageRequest: false, extractedPrompt: clean };
  }

  const prefixMatch = clean.match(IMAGE_COMMAND_PREFIX_RE);
  if (prefixMatch && prefixMatch[1]?.trim().length >= 2) {
    return {
      isImageRequest: true,
      extractedPrompt: prefixMatch[1].trim(),
    };
  }

  const inlineMatch = clean.match(IMAGE_INLINE_VERB_RE);
  if (inlineMatch && inlineMatch[1]?.trim().length >= 2) {
    return {
      isImageRequest: true,
      extractedPrompt: inlineMatch[1].trim(),
    };
  }

  if (/^(?:tạo\s+(?:hình\s+)?ảnh|vẽ\s+(?:hình\s+)?ảnh|vẽ\s+tranh)$/i.test(clean)) {
    return { isImageRequest: true, extractedPrompt: clean };
  }

  return { isImageRequest: false, extractedPrompt: clean };
}

export function resolveImageGenerationPrompt(
  prompt: string,
  attachmentNames: string[] = []
): string {
  const clean = prompt.trim();
  if (clean) return clean;
  if (attachmentNames.length > 0) {
    return `Tạo hình ảnh lấy cảm hứng từ nội dung tệp đính kèm: ${attachmentNames.join(', ')}`;
  }
  return '';
}

export function buildConversationTitle(firstPrompt: string, fallback = 'Cuộc trò chuyện mới'): string {
  const clean = firstPrompt.replace(/\s+/g, ' ').trim();
  if (!clean) return fallback;
  return clean.length > 56 ? `${clean.slice(0, 53)}...` : clean;
}

export interface FreeTierOptionMeta {
  value: FreeTierStatus;
  label: FreeTierStatus;
  shortDescription: string;
  tone: 'emerald' | 'sky' | 'amber';
}

export const FREE_TIER_OPTIONS: FreeTierOptionMeta[] = [
  {
    value: 'Miễn phí hoàn toàn',
    label: 'Miễn phí hoàn toàn',
    shortDescription:
      'Sử dụng miễn phí mà không có hạn mức sử dụng bắt buộc.',
    tone: 'emerald',
  },
  {
    value: 'Mã nguồn mở',
    label: 'Mã nguồn mở',
    shortDescription:
      'Mã nguồn công khai theo giấy phép dự án; dịch vụ lưu trữ đi kèm có thể không miễn phí.',
    tone: 'sky',
  },
  {
    value: 'Miễn phí có giới hạn',
    label: 'Miễn phí có giới hạn',
    shortDescription:
      'Có giới hạn lượt sử dụng, ảnh/video, token hoặc hạn mức theo ngày/tháng.',
    tone: 'amber',
  },
];

export const TOOL_CATEGORY_OPTIONS: Array<{ id: ToolCategoryId; label: string }> = [
  { id: 'ai-tao-video', label: 'AI tạo video' },
  { id: 'ai-tao-code', label: 'AI tạo code' },
  { id: 'ai-tao-hinh-anh', label: 'AI tạo hình ảnh' },
  { id: 'ai-tao-nhac', label: 'Tạo nhạc, công cụ AI' },
];

const VALID_CATEGORIES = new Set<ToolCategoryId>([
  'ai-tao-video',
  'ai-tao-code',
  'ai-tao-hinh-anh',
  'ai-tao-nhac',
]);

export function isValidFreeTierStatus(value: unknown): value is FreeTierStatus {
  return (
    value === 'Miễn phí hoàn toàn' ||
    value === 'Mã nguồn mở' ||
    value === 'Miễn phí có giới hạn'
  );
}

export function getToolFreeTierStatus(
  tool: Pick<ToolItem, 'freeTierStatus' | 'badges'>
): FreeTierStatus | null {
  if (isValidFreeTierStatus(tool.freeTierStatus)) {
    return tool.freeTierStatus;
  }
  const badges = Array.isArray(tool.badges) ? tool.badges : [];
  if (badges.includes('Miễn phí hoàn toàn')) return 'Miễn phí hoàn toàn';
  if (badges.includes('Mã nguồn mở')) return 'Mã nguồn mở';
  if (badges.includes('Miễn phí có giới hạn')) return 'Miễn phí có giới hạn';
  return null;
}

export function syncToolBadges(
  freeTierStatus: FreeTierStatus,
  existingBadges: TierBadge[] = []
): TierBadge[] {
  const next: TierBadge[] = [freeTierStatus];
  if (existingBadges.includes('Không cần đăng ký')) {
    next.push('Không cần đăng ký');
  }
  return next;
}

export function sanitizeProsConsList(items: unknown): string[] {
  if (!Array.isArray(items)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of items) {
    if (typeof raw !== 'string') continue;
    const cleaned = raw.replace(/\s+/g, ' ').trim().slice(0, 300);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(cleaned);
    if (result.length >= 25) break;
  }
  return result;
}

export interface NormalizedToolInput {
  name: string;
  provider: string;
  url: string;
  domain: string;
  logoUrl?: string;
  category: ToolCategoryId;
  featured: boolean;
  freeTierStatus: FreeTierStatus;
  badges: TierBadge[];
  description: string;
  freeTierNote: string;
  warningNote?: string;
  pros: string[];
  cons: string[];
}

export function validateAndNormalizeToolInput(
  raw: Record<string, unknown>,
  existingBadges: TierBadge[] = []
): { ok: true; data: NormalizedToolInput } | { ok: false; error: string } {
  const name = typeof raw.name === 'string' ? raw.name.replace(/\s+/g, ' ').trim() : '';
  if (!name) {
    return { ok: false, error: 'Vui lòng nhập Tên công cụ AI.' };
  }

  const rawUrl = typeof raw.url === 'string' ? raw.url.trim() : '';
  if (!rawUrl) {
    return { ok: false, error: 'Vui lòng nhập URL trang web.' };
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(rawUrl);
  } catch {
    return { ok: false, error: 'URL trang web không hợp lệ (cần bắt đầu bằng https:// hoặc http://).' };
  }
  if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
    return { ok: false, error: 'URL trang web phải sử dụng giao thức http:// hoặc https://.' };
  }

  const rawCategory = raw.category;
  const category: ToolCategoryId =
    typeof rawCategory === 'string' && VALID_CATEGORIES.has(rawCategory as ToolCategoryId)
      ? (rawCategory as ToolCategoryId)
      : 'ai-tao-video';

  if (!isValidFreeTierStatus(raw.freeTierStatus)) {
    return {
      ok: false,
      error:
        'Vui lòng chọn chính xác một trong ba trạng thái miễn phí (Miễn phí hoàn toàn, Mã nguồn mở hoặc Miễn phí có giới hạn).',
    };
  }
  const freeTierStatus = raw.freeTierStatus;

  const provider =
    typeof raw.provider === 'string' && raw.provider.trim()
      ? raw.provider.trim().slice(0, 120)
      : 'Chưa rõ';

  const description =
    typeof raw.description === 'string' ? raw.description.trim().slice(0, 1000) : '';

  const rawFreeNote =
    typeof raw.freeTierNote === 'string' ? raw.freeTierNote.trim().slice(0, 300) : '';
  const freeTierNote = rawFreeNote || freeTierStatus;

  const warningNote =
    typeof raw.warningNote === 'string' && raw.warningNote.trim()
      ? raw.warningNote.trim().slice(0, 400)
      : undefined;

  let logoUrl: string | undefined;
  if (typeof raw.logoUrl === 'string' && raw.logoUrl.trim()) {
    const cleanLogo = raw.logoUrl.trim();
    if (cleanLogo.startsWith('/')) {
      logoUrl = cleanLogo;
    } else {
      try {
        const parsedLogo = new URL(cleanLogo);
        if (parsedLogo.protocol !== 'http:' && parsedLogo.protocol !== 'https:') {
          return { ok: false, error: 'URL logo phải bắt đầu bằng https://, http:// hoặc /.' };
        }
        logoUrl = parsedLogo.toString();
      } catch {
        return { ok: false, error: 'URL logo / hình ảnh không hợp lệ.' };
      }
    }
  }

  const pros = sanitizeProsConsList(raw.pros);
  const cons = sanitizeProsConsList(raw.cons);
  const badges = syncToolBadges(freeTierStatus, existingBadges);
  const domain = parsedUrl.hostname.replace(/^www\./, '');

  return {
    ok: true,
    data: {
      name: name.slice(0, 120),
      provider,
      url: parsedUrl.toString(),
      domain,
      logoUrl,
      category,
      featured: Boolean(raw.featured),
      freeTierStatus,
      badges,
      description,
      freeTierNote,
      warningNote,
      pros,
      cons,
    },
  };
}

export function matchesToolFilter(
  tool: ToolItem,
  filter: ToolFilterKey,
  likedIds: Set<string>
): boolean {
  const status = getToolFreeTierStatus(tool);
  switch (filter) {
    case 'all':
      return true;
    case 'free':
      return status === 'Miễn phí hoàn toàn';
    case 'open-source':
      return status === 'Mã nguồn mở';
    case 'no-signup':
      return tool.badges.includes('Không cần đăng ký');
    case 'liked':
      return likedIds.has(tool.id);
    default:
      return true;
  }
}

export function filterAndSortTools(
  tools: ToolItem[],
  options: {
    search: string;
    filter: ToolFilterKey;
    sort: ToolSortKey;
    likedIds: Set<string>;
    visitCounts?: Record<string, number>;
    likeCounts?: Record<string, number>;
  }
): ToolItem[] {
  const query = options.search.trim().toLowerCase();

  const filtered = tools.filter((tool) => {
    if (!matchesToolFilter(tool, options.filter, options.likedIds)) {
      return false;
    }
    if (!query) return true;
    const haystack = [
      tool.name,
      tool.provider,
      tool.description,
      tool.freeTierNote,
      tool.warningNote ?? '',
      tool.domain,
      ...(tool.features ?? []),
      ...(tool.pros ?? []),
      ...(tool.cons ?? []),
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(query);
  });

  const sorted = [...filtered];
  if (options.sort === 'alpha') {
    sorted.sort((a, b) => a.name.localeCompare(b.name, 'vi'));
  } else if (options.sort === 'popular') {
    sorted.sort((a, b) => {
      const scoreA =
        (options.visitCounts?.[a.id] ?? a.visits ?? 0) +
        (options.likeCounts?.[a.id] ?? 0) * 3 +
        (a.featured ? 5 : 0);
      const scoreB =
        (options.visitCounts?.[b.id] ?? b.visits ?? 0) +
        (options.likeCounts?.[b.id] ?? 0) * 3 +
        (b.featured ? 5 : 0);
      return scoreB - scoreA;
    });
  }
  return sorted;
}

export function filterModels(
  models: AIModelItem[],
  search: string,
  category: 'Tất cả' | ModelCategory
): AIModelItem[] {
  const q = search.trim().toLowerCase();
  return models.filter((m) => {
    if (category !== 'Tất cả' && m.category !== category) return false;
    if (!q) return true;
    return [m.name, m.provider, m.description, m.freeInfo, ...m.features]
      .join(' ')
      .toLowerCase()
      .includes(q);
  });
}

export function countToolsByCategory(
  tools: ToolItem[]
): Record<ToolCategoryId, number> {
  const counts: Record<ToolCategoryId, number> = {
    'ai-tao-video': 0,
    'ai-tao-code': 0,
    'ai-tao-hinh-anh': 0,
    'ai-tao-nhac': 0,
  };
  for (const t of tools) {
    counts[t.category] = (counts[t.category] ?? 0) + 1;
  }
  return counts;
}
