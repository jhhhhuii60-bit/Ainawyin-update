import type {
  AIModelItem,
  ChatModelId,
  ChatQuotaInfo,
  ImageModelId,
  ModelCategory,
  ToolCategoryId,
  ToolFilterKey,
  ToolItem,
  ToolSortKey,
} from './types';

export interface ChatModelOption {
  id: ChatModelId;
  label: string;
  shortLabel: string;
  provider: 'Tự động' | 'Gemini' | 'Groq' | 'OpenRouter';
  supportsMultimodal: boolean;
  supportsImages: boolean;
}

export const CHAT_MODEL_OPTIONS: ChatModelOption[] = [
  {
    id: 'auto',
    label: 'Tự động (Gemini → Groq → OpenRouter)',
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
];

export interface ImageModelOption {
  id: ImageModelId;
  label: string;
  shortLabel: string;
  provider: 'Tự động' | 'OpenRouter' | 'DeepAI' | 'Groq';
}

export const IMAGE_MODEL_OPTIONS: ImageModelOption[] = [
  {
    id: 'auto',
    label: 'Tự động (OpenRouter Image → DeepAI → AI SVG)',
    shortLabel: 'Tự động',
    provider: 'Tự động',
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
];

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

export const DAILY_CHAT_LIMIT = 30;
export const DAILY_IMAGE_LIMIT = 15;

export function getTodayDateKey(now: Date = new Date()): string {
  // Use UTC+7 (Vietnam time) for predictable daily quota resets
  const vnMs = now.getTime() + 7 * 60 * 60 * 1000;
  const vnDate = new Date(vnMs);
  const year = vnDate.getUTCFullYear();
  const month = String(vnDate.getUTCMonth() + 1).padStart(2, '0');
  const day = String(vnDate.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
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

  // Do not redirect meta-questions about AI tools, writing prompts, or analyzing attached images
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

export function matchesToolFilter(
  tool: ToolItem,
  filter: ToolFilterKey,
  likedIds: Set<string>
): boolean {
  switch (filter) {
    case 'all':
      return true;
    case 'free':
      return tool.badges.includes('Miễn phí hoàn toàn');
    case 'open-source':
      return tool.badges.includes('Mã nguồn mở');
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
  // 'recommended' preserves curated order (featured first within section)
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
