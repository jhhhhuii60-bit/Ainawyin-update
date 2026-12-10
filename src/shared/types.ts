export type ToolCategoryId =
  | 'ai-tao-video'
  | 'ai-tao-code'
  | 'ai-tao-hinh-anh'
  | 'ai-tao-nhac';

export type TierBadge =
  | 'Miễn phí hoàn toàn'
  | 'Miễn phí có giới hạn'
  | 'Mã nguồn mở'
  | 'Không cần đăng ký';

export interface ToolItem {
  id: string;
  name: string;
  provider: string;
  url: string;
  domain: string;
  category: ToolCategoryId;
  featured: boolean;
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
  username: string;
  email: string;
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
  | 'openrouter:openrouter/free';

export type ImageModelId =
  | 'auto'
  | 'openrouter:google/gemini-3.1-flash-lite-image'
  | 'openrouter:google/gemini-2.5-flash-image'
  | 'openrouter:google/gemini-nano-banana-3'
  | 'openrouter:openai/gpt-5-image'
  | 'deepai:text2img'
  | 'groq:openai/gpt-oss-120b-svg'
  | 'openrouter:free-svg';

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

export type ToolFilterKey =
  | 'all'
  | 'free'
  | 'open-source'
  | 'no-signup'
  | 'liked';

export type ToolSortKey = 'recommended' | 'popular' | 'alpha';
