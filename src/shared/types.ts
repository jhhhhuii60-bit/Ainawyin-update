export type ToolCategoryId =
  | 'ai-tao-video'
  | 'ai-tao-code'
  | 'ai-tao-hinh-anh'
  | 'ai-tao-nhac';

export type FreeTierStatus =
  | 'Miễn phí hoàn toàn'
  | 'Mã nguồn mở'
  | 'Miễn phí có giới hạn';

export type TierBadge =
  | FreeTierStatus
  | 'Không cần đăng ký';

export interface ToolItem {
  id: string;
  name: string;
  provider: string;
  url: string;
  domain: string;
  logoUrl?: string;
  category: ToolCategoryId;
  featured: boolean;
  freeTierStatus?: FreeTierStatus;
  badges: TierBadge[];
  description: string;
  freeTierNote: string;
  warningNote?: string;
  pros?: string[];
  cons?: string[];
  features?: string[];
  visits: number;
  likesCount?: number;
}

export type ModelCategory =
  | 'Ngôn ngữ & trò chuyện'
  | 'Lập trình'
  | 'Tạo hình ảnh'
  | 'Tạo video'
  | 'Đa phương thức';

export interface AIModelItem {
  id: string;
  name: string;
  provider: string;
  category: ModelCategory;
  featured: boolean;
  description: string;
  freeInfo: string;
  note?: string;
  features: string[];
  accessLabel: string;
  url: string;
}

export interface UserPublic {
  id: string;
  uid?: string;
  username: string;
  email: string;
  role?: 'user' | 'admin';
  disabled?: boolean;
  emailVerified?: boolean;
  authProvider?: 'firebase' | 'legacy';
  createdAt: string;
}

export interface ChatQuotaInfo {
  limit: number;
  used: number;
  remaining: number;
  date: string;
}

export interface GalleryComment {
  id: string;
  itemId: string;
  author: string;
  text: string;
  createdAt: string;
}

export type MediaStatus = 'pending' | 'approved';

export interface GalleryMediaItem {
  id: string;
  type: 'image' | 'video';
  title: string;
  description: string;
  url: string;
  fileName: string;
  uploadedBy: string;
  status: MediaStatus;
  createdAt: string;
  comments: GalleryComment[];
}

export interface ToolSuggestion {
  id: string;
  name: string;
  category: string;
  url: string;
  note: string;
  createdAt: string;
  status: 'pending' | 'reviewed';
}

export type ChatModelId =
  | 'auto'
  | 'gemini-4-hydrogen'
  | 'gemini-3.1-flash-lite'
  | 'groq:qwen/qwen3.8-27b'
  | 'groq:openai/gpt-oss-120b'
  | 'openrouter:meta/muse-ember-1.1:free'
  | 'openrouter:nvidia/nemotron-3.5-super-vl:free'
  | 'openrouter:openrouter/free'
  | `pollinations:${string}`
  | `bansos:${string}`
  | `numes:${string}`
  | `anymodel:${string}`
  | `freemodel:${string}`
  | `llmflux:${string}`
  | `aiml:${string}`
  | `xpl:${string}`;

export type ImageModelId =
  | 'auto'
  | 'openrouter:google/gemini-3.1-flash-lite-image'
  | 'openrouter:google/gemini-2.5-flash-image'
  | 'openrouter:google/gemini-nano-banana-3'
  | 'openrouter:openai/gpt-5-image'
  | 'hf:black-forest-labs/FLUX.1-schnell'
  | 'deepai:text2img'
  | 'groq:openai/gpt-oss-120b-svg'
  | 'openrouter:free-svg'
  | `pollinations:${string}`
  | `anymodel:${string}`
  | `freemodel:${string}`
  | `aiml:${string}`
  | `xpl:${string}`;

export type VideoModelId =
  | 'auto'
  | 'hf:Wan-AI/Wan2.2-TI2V-5B'
  | 'hf:Wan-AI/Wan2.2-T2V-A14B'
  | 'hf:Wan-AI/Wan2.1-T2V-1.3B'
  | 'ltx:ltx-2-3-fast'
  | 'hf:tencent/HunyuanVideo'
  | 'gemini:veo'
  | `anymodel:${string}`
  | `aiml:${string}`
  | `xpl:${string}`;

export type VideoAspectRatio = '16:9' | '9:16' | '1:1';
export type VideoJobStatus = 'queued' | 'processing' | 'completed' | 'failed';

export interface GeneratedVideoItem {
  id: string;
  uid: string;
  prompt: string;
  modelUsed: string;
  aspectRatio: VideoAspectRatio;
  duration: 5;
  resolution: '480p';
  status: VideoJobStatus;
  progress: number;
  videoUrl?: string;
  referenceImageName?: string;
  errorMessage?: string;
  dateKey: string;
  createdAt: string;
  updatedAt: string;
}

export interface GeneratedImageHistoryItem {
  id: string;
  uid: string;
  prompt: string;
  modelUsed: string;
  imageUrl: string;
  attachmentNames?: string[];
  dateKey: string;
  createdAt: string;
}

export interface ChatConversationItem {
  id: string;
  uid: string;
  title: string;
  mode: 'chat' | 'image';
  modelId: string;
  messageCount: number;
  lastMessagePreview: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatAttachmentPreview {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  kind: 'image' | 'video' | 'file';
  previewUrl?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  mode: 'chat' | 'image';
  content: string;
  imageUrl?: string;
  promptUsed?: string;
  attachments?: ChatAttachmentPreview[];
  modelUsed?: string;
  switchedNotice?: string;
  createdAt: string;
}

export interface SystemNoticeConfig {
  id: string;
  version: string;
  headline: string;
  announcement: string;
  maintenanceMode: boolean;
  maintenanceMessage?: string;
  updatedAt: string;
}

export interface AdminUserSummary {
  id: string;
  uid?: string;
  username: string;
  email: string;
  role: 'user' | 'admin';
  disabled: boolean;
  authProvider: 'firebase' | 'legacy';
  createdAt: string;
  chatUsedToday: number;
  imageUsedToday: number;
  videoUsedToday: number;
  totalImages: number;
  totalVideos: number;
}

export interface ApiHealthItem {
  id: string;
  name: string;
  category: 'chat' | 'image' | 'video' | 'firebase';
  configured: boolean;
  status: 'ok' | 'unconfigured' | 'auth_failed' | 'limited';
  detail: string;
}

export interface ActivityLogItem {
  id: string;
  uid: string;
  username: string;
  action: 'chat' | 'image' | 'video' | 'auth' | 'admin';
  detail: string;
  status: 'success' | 'failed';
  createdAt: string;
}

export type ToolFilterKey =
  | 'all'
  | 'free'
  | 'open-source'
  | 'no-signup'
  | 'liked';

export type ToolSortKey = 'recommended' | 'popular' | 'alpha';
