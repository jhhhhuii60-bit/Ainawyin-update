import { GoogleGenAI, type Part } from '@google/genai';
import { isTextLikeFile, resolveImageGenerationPrompt } from '../src/shared/logic.ts';
import type { ChatModelId, ImageModelId } from '../src/shared/types.ts';

export interface ConversationTurn {
  role: 'user' | 'model';
  text: string;
}

export interface UploadedAttachment {
  originalName: string;
  mimeType: string;
  buffer: Buffer;
  size: number;
}

export interface ChatGenerationResult {
  reply: string;
  modelUsed: string;
  switchedNotice?: string;
}

export class AiModelError extends Error {
  code: 'QUOTA_OR_UNAVAILABLE' | 'KEY_MISSING' | 'UNSUPPORTED_ATTACHMENT' | 'UPSTREAM_ERROR';
  canSwitchModel: boolean;

  constructor(
    message: string,
    code: AiModelError['code'],
    canSwitchModel = true
  ) {
    super(message);
    this.name = 'AiModelError';
    this.code = code;
    this.canSwitchModel = canSwitchModel;
  }
}

const SYSTEM_INSTRUCTION = `Bạn là trợ lý Chat AI chính thức của nền tảng AiNawyin (website tổng hợp các công cụ AI miễn phí do nawyin tuyển chọn).
Hãy trả lời bằng tiếng Việt tự nhiên, rõ ràng, thân thiện và hữu ích (hoặc theo ngôn ngữ người dùng sử dụng).
Sử dụng định dạng Markdown gọn gàng (tiêu đề, danh sách gạch đầu dòng, in đậm, khối code có tên ngôn ngữ như \`\`\`html, \`\`\`tsx, \`\`\`python) khi thích hợp.
Khi người dùng gửi kèm ảnh, video hoặc tệp tin, hãy phân tích chi tiết nội dung nhận được và trả lời đúng trọng tâm.`;

const MODEL_LABELS: Record<string, string> = {
  'gemini-4-hydrogen': 'Gemini 4 Hydrogen',
  'gemini-3.1-flash-lite': 'Gemini 3.1 Flash Lite',
  'qwen/qwen3.8-27b': 'Groq · Qwen 3.8 27B',
  'openai/gpt-oss-120b': 'Groq · GPT OSS 120B',
  'meta/muse-ember-1.1:free': 'OpenRouter · Muse Ember 1.1',
  'nvidia/nemotron-3.5-super-vl:free': 'OpenRouter · Nemotron 3.5 VL',
  'openrouter/free': 'OpenRouter · Free Auto',
};

type OpenRouterModelId =
  | 'meta/muse-ember-1.1:free'
  | 'nvidia/nemotron-3.5-super-vl:free'
  | 'openrouter/free';

function getGeminiApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') return null;
  return key;
}

function getGroqApiKey(): string | null {
  const key = process.env.GROQ_API_KEY?.trim();
  if (!key || key === 'MY_GROQ_API_KEY') return null;
  return key;
}

function getOpenRouterApiKey(): string | null {
  const key = process.env.OPENROUTER_API_KEY?.trim();
  if (!key || key === 'MY_OPENROUTER_API_KEY') return null;
  return key;
}

function getHfToken(): string | null {
  const key = process.env.HF_TOKEN?.trim() || process.env.HUGGINGFACE_API_KEY?.trim();
  if (!key || key.startsWith('MY_')) return null;
  return key;
}

function getPollinationsApiKey(): string | null {
  const key = process.env.POLLINATIONS_API_KEY?.trim();
  if (!key || key.startsWith('MY_')) return null;
  return key;
}

function getXplApiKey(): string | null {
  const key = process.env.XPL_API_KEY?.trim();
  if (!key || key.startsWith('MY_')) return null;
  return key;
}

function getBansosApiKey(): string | null {
  const key = process.env.BANSOS_API_KEY?.trim();
  if (!key || key.startsWith('MY_')) return null;
  return key;
}

function getBansosBaseUrl(): string {
  const raw = process.env.BANSOS_BASE_URL?.trim() || 'https://bansos.gratis/v1';
  return raw.replace(/\/+$/, '');
}

function getNumesApiKey(): string | null {
  const key = process.env.NUMES_API_KEY?.trim();
  if (!key || key.startsWith('MY_')) return null;
  return key;
}

function getAnyModelApiKey(): string | null {
  const key = process.env.ANYMODEL_API_KEY?.trim();
  if (!key || key.startsWith('MY_')) return null;
  return key;
}

function getAnyModelBaseUrl(): string {
  const raw = process.env.ANYMODEL_BASE_URL?.trim() || 'https://anymodel.org/v1';
  return raw.replace(/\/+$/, '');
}

function getFreeModelApiKey(): string | null {
  const key = process.env.FREEMODEL_API_KEY?.trim();
  if (!key || key.startsWith('MY_')) return null;
  return key;
}

function getFreeModelBaseUrl(): string {
  const raw = process.env.FREEMODEL_BASE_URL?.trim() || 'https://freemodel.in/v1';
  return raw.replace(/\/+$/, '');
}

function getLlmFluxApiKey(): string | null {
  const key = process.env.LLMFLUX_API_KEY?.trim();
  if (!key || key.startsWith('MY_')) return null;
  return key;
}

function getLlmFluxBaseUrl(): string {
  const raw = process.env.LLMFLUX_BASE_URL?.trim() || 'https://api.llmflux.dev/v1';
  return raw.replace(/\/+$/, '');
}

function getAimlApiKey(): string | null {
  const key = process.env.AIML_API_KEY?.trim();
  if (!key || key.startsWith('MY_')) return null;
  return key;
}

function getAimlBaseUrl(): string {
  const raw = process.env.AIML_BASE_URL?.trim() || 'https://api.aimlapi.com/v1';
  return raw.replace(/\/+$/, '');
}

function createGeminiClient(): GoogleGenAI {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new AiModelError(
      'Chưa cấu hình GEMINI_API_KEY trên máy chủ.',
      'KEY_MISSING',
      Boolean(
        getGroqApiKey() ||
          getOpenRouterApiKey() ||
          getPollinationsApiKey() ||
          getAnyModelApiKey() ||
          getFreeModelApiKey() ||
          getBansosApiKey() ||
          getNumesApiKey() ||
          getLlmFluxApiKey() ||
          getXplApiKey() ||
          getAimlApiKey()
      )
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function resolveMimeType(mimeType: string, fileName: string): string {
  const cleanMime = (mimeType || '').split(';')[0].trim().toLowerCase();
  if (cleanMime && cleanMime !== 'application/octet-stream') {
    return cleanMime;
  }
  const ext = (fileName.split('.').pop() || '').toLowerCase();
  const extMap: Record<string, string> = {
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    webp: 'image/webp',
    gif: 'image/gif',
    mp4: 'video/mp4',
    webm: 'video/webm',
    mov: 'video/quicktime',
    avi: 'video/x-msvideo',
    mkv: 'video/x-matroska',
    mp3: 'audio/mpeg',
    wav: 'audio/wav',
    ogg: 'audio/ogg',
    pdf: 'application/pdf',
    json: 'application/json',
    txt: 'text/plain',
    md: 'text/markdown',
    csv: 'text/csv',
    html: 'text/html',
    css: 'text/css',
    js: 'application/javascript',
    ts: 'application/typescript',
    py: 'text/x-python',
  };
  return extMap[ext] || 'application/octet-stream';
}

function isGeminiBinarySupported(mime: string): boolean {
  return (
    mime.startsWith('image/') ||
    mime.startsWith('video/') ||
    mime.startsWith('audio/') ||
    mime === 'application/pdf'
  );
}

function isQuotaOrTransientError(err: unknown): boolean {
  const msg = (err instanceof Error ? err.message : String(err ?? '')).toLowerCase();
  return (
    msg.includes('503') ||
    msg.includes('unavailable') ||
    msg.includes('high demand') ||
    msg.includes('429') ||
    msg.includes('resource_exhausted') ||
    msg.includes('quota') ||
    msg.includes('rate_limit') ||
    msg.includes('rate limit') ||
    msg.includes('rate-limited') ||
    msg.includes('limit exceeded') ||
    msg.includes('expired') ||
    msg.includes('overloaded') ||
    msg.includes('key_missing') ||
    msg.includes('api_key_invalid') ||
    msg.includes('permission_denied') ||
    msg.includes('provider returned error')
  );
}

function cleanReasoningTags(raw: string): string {
  const stripped = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  return stripped || raw.trim();
}

async function callGeminiModel(
  model: 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite',
  prompt: string,
  history: ConversationTurn[],
  attachments: UploadedAttachment[]
): Promise<string> {
  const ai = createGeminiClient();
  const userParts: Part[] = [];

  const textPrompt =
    prompt.trim() ||
    'Hãy phân tích chi tiết nội dung ảnh, video hoặc tệp đính kèm tôi vừa gửi.';
  userParts.push({ text: textPrompt });

  for (const att of attachments) {
    const mime = resolveMimeType(att.mimeType, att.originalName);
    if (isTextLikeFile(mime, att.originalName)) {
      const content = att.buffer.toString('utf8').slice(0, 60000);
      userParts.push({
        text: `\n[Nội dung tệp đính kèm: ${att.originalName}]\n\`\`\`\n${content}\n\`\`\``,
      });
    } else if (isGeminiBinarySupported(mime)) {
      userParts.push({
        inlineData: {
          mimeType: mime,
          data: att.buffer.toString('base64'),
        },
      });
    } else {
      userParts.push({
        text: `\n[Người dùng đã đính kèm tệp nhị phân: ${att.originalName} (${mime}, ${att.size} bytes)]`,
      });
    }
  }

  const contents = [
    ...history.slice(-10).map((turn) => ({
      role: turn.role,
      parts: [{ text: turn.text }],
    })),
    {
      role: 'user' as const,
      parts: userParts,
    },
  ];

  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
        },
      });
      const text = response.text?.trim();
      if (text) return text;
      lastErr = new Error('EMPTY_MODEL_RESPONSE');
    } catch (err) {
      lastErr = err;
      if (!isQuotaOrTransientError(err)) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 300));
    }
  }

  throw lastErr instanceof Error ? lastErr : new Error('GEMINI_ERROR');
}

async function callGroqModel(
  requestedGroqId: 'qwen/qwen3.8-27b' | 'openai/gpt-oss-120b',
  prompt: string,
  history: ConversationTurn[],
  attachments: UploadedAttachment[]
): Promise<{ text: string; actualModelId: string; autoVisionNote?: string }> {
  const groqKey = getGroqApiKey();
  if (!groqKey) {
    throw new AiModelError(
      'Chưa cấu hình GROQ_API_KEY trên máy chủ.',
      'KEY_MISSING',
      Boolean(getGeminiApiKey() || getOpenRouterApiKey())
    );
  }

  const normalizedAtts = attachments.map((att) => ({
    att,
    mime: resolveMimeType(att.mimeType, att.originalName),
  }));

  const hasImage = normalizedAtts.some((item) => item.mime.startsWith('image/'));
  const hasUnsupportedVideoOrPdf = normalizedAtts.some(
    (item) =>
      !item.mime.startsWith('image/') && !isTextLikeFile(item.mime, item.att.originalName)
  );

  let effectiveModel = requestedGroqId;
  let autoVisionNote: string | undefined;
  if (hasImage && effectiveModel !== 'qwen/qwen3.8-27b') {
    effectiveModel = 'qwen/qwen3.8-27b';
    autoVisionNote =
      'Đã dùng Groq · Qwen 3.8 27B để đọc trực tiếp hình ảnh đính kèm.';
  }

  const textChunks: string[] = [];
  if (prompt.trim()) {
    textChunks.push(prompt.trim());
  } else if (hasImage) {
    textChunks.push('Hãy mô tả và phân tích chi tiết hình ảnh tôi vừa gửi.');
  } else {
    textChunks.push('Hãy đọc và phân tích chi tiết nội dung tệp đính kèm tôi vừa gửi.');
  }

  const imageBlocks: Array<{ type: 'image_url'; image_url: { url: string } }> = [];
  const skippedBinaryNames: string[] = [];

  for (const { att, mime } of normalizedAtts) {
    if (mime.startsWith('image/')) {
      imageBlocks.push({
        type: 'image_url',
        image_url: {
          url: `data:${mime};base64,${att.buffer.toString('base64')}`,
        },
      });
    } else if (isTextLikeFile(mime, att.originalName)) {
      const textContent = att.buffer.toString('utf8').slice(0, 60000);
      textChunks.push(
        `\n[Nội dung tệp: ${att.originalName}]\n\`\`\`\n${textContent}\n\`\`\``
      );
    } else {
      skippedBinaryNames.push(`${att.originalName} (${mime})`);
    }
  }

  if (
    hasUnsupportedVideoOrPdf &&
    imageBlocks.length === 0 &&
    !prompt.trim() &&
    skippedBinaryNames.length === normalizedAtts.length
  ) {
    throw new AiModelError(
      `Model Groq hiện tại chưa hỗ trợ đọc trực tiếp video/tệp nhị phân (${skippedBinaryNames.join(', ')}). Hãy chuyển sang OpenRouter · Muse Ember 1.1 hoặc Gemini để phân tích video/tệp!`,
      'UNSUPPORTED_ATTACHMENT',
      true
    );
  }

  if (skippedBinaryNames.length > 0) {
    textChunks.push(
      `\n[Lưu ý cho trợ lý: Người dùng có đính kèm tệp video/nhị phân (${skippedBinaryNames.join(', ')}), nhưng endpoint Groq hiện chỉ đọc được văn bản, tệp code/text và hình ảnh. Hãy giải đáp phần câu hỏi/ảnh/tệp text và nhắc nhẹ người dùng có thể dùng OpenRouter Muse Ember 1.1 hoặc Gemini để xem trực tiếp video hoặc PDF.]`
    );
  }

  const messages: Array<{
    role: 'system' | 'user' | 'assistant';
    content:
      | string
      | Array<
          | { type: 'text'; text: string }
          | { type: 'image_url'; image_url: { url: string } }
        >;
  }> = [
    { role: 'system', content: SYSTEM_INSTRUCTION },
    ...history.slice(-10).map((turn) => ({
      role: (turn.role === 'model' ? 'assistant' : 'user') as 'assistant' | 'user',
      content: turn.text,
    })),
  ];

  if (imageBlocks.length > 0) {
    messages.push({
      role: 'user',
      content: [
        { type: 'text', text: textChunks.join('\n') },
        ...imageBlocks,
      ],
    });
  } else {
    messages.push({
      role: 'user',
      content: textChunks.join('\n'),
    });
  }

  const groqController = new AbortController();
  const groqTimer = setTimeout(() => groqController.abort(), 16000);
  let response: Response;
  let data: {
    choices?: Array<{ message?: { content?: string } }>;
    error?: { message?: string; code?: string };
  } = {};
  try {
    response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${groqKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: effectiveModel,
        messages,
        temperature: 0.7,
        max_tokens: 2048,
      }),
      signal: groqController.signal,
    });

    data = (await response.json().catch(() => ({}))) as typeof data;
  } finally {
    clearTimeout(groqTimer);
  }

  if (!response.ok) {
    const errMessage = data.error?.message || `Groq API HTTP ${response.status}`;
    if (response.status === 429 || response.status === 503 || response.status === 402) {
      throw new AiModelError(errMessage, 'QUOTA_OR_UNAVAILABLE', true);
    }
    if (response.status === 400 && errMessage.toLowerCase().includes('image')) {
      throw new AiModelError(
        'Không thể đọc hình ảnh đính kèm (hãy thử ảnh PNG/JPG/WEBP rõ nét có kích thước từ 28×28 px trở lên).',
        'UNSUPPORTED_ATTACHMENT',
        true
      );
    }
    throw new AiModelError(errMessage, 'UPSTREAM_ERROR', true);
  }

  const rawText = data.choices?.[0]?.message?.content;
  if (!rawText) {
    throw new Error('EMPTY_GROQ_RESPONSE');
  }

  return {
    text: cleanReasoningTags(rawText),
    actualModelId: effectiveModel,
    autoVisionNote,
  };
}

async function callOpenRouterModel(
  requestedOpenRouterId: OpenRouterModelId,
  prompt: string,
  history: ConversationTurn[],
  attachments: UploadedAttachment[]
): Promise<{ text: string; actualModelId: string; switchedNote?: string }> {
  const openRouterKey = getOpenRouterApiKey();
  if (!openRouterKey) {
    throw new AiModelError(
      'Chưa cấu hình OPENROUTER_API_KEY trên máy chủ.',
      'KEY_MISSING',
      Boolean(getGeminiApiKey() || getGroqApiKey())
    );
  }

  const normalizedAtts = attachments.map((att) => ({
    att,
    mime: resolveMimeType(att.mimeType, att.originalName),
  }));

  const hasVideo = normalizedAtts.some((item) => item.mime.startsWith('video/'));
  const hasPdfOrBinary = normalizedAtts.some(
    (item) =>
      !item.mime.startsWith('image/') &&
      !item.mime.startsWith('video/') &&
      !isTextLikeFile(item.mime, item.att.originalName)
  );

  let effectiveModel: OpenRouterModelId = requestedOpenRouterId;
  let switchedNote: string | undefined;
  if ((hasVideo || hasPdfOrBinary) && effectiveModel === 'openrouter/free') {
    effectiveModel = 'meta/muse-ember-1.1:free';
    switchedNote =
      'Đã chọn OpenRouter · Muse Ember 1.1 để hỗ trợ đọc trực tiếp video/tệp đính kèm.';
  }

  const textChunks: string[] = [];
  if (prompt.trim()) {
    textChunks.push(prompt.trim());
  } else {
    textChunks.push('Hãy phân tích chi tiết nội dung ảnh, video hoặc tệp đính kèm tôi vừa gửi.');
  }

  type OpenRouterContentPart =
    | { type: 'text'; text: string }
    | { type: 'image_url'; image_url: { url: string } }
    | { type: 'video_url'; video_url: { url: string } }
    | { type: 'file'; file: { filename: string; file_data: string } };

  const mediaParts: OpenRouterContentPart[] = [];

  for (const { att, mime } of normalizedAtts) {
    if (mime.startsWith('image/')) {
      mediaParts.push({
        type: 'image_url',
        image_url: {
          url: `data:${mime};base64,${att.buffer.toString('base64')}`,
        },
      });
    } else if (mime.startsWith('video/')) {
      mediaParts.push({
        type: 'video_url',
        video_url: {
          url: `data:${mime};base64,${att.buffer.toString('base64')}`,
        },
      });
    } else if (isTextLikeFile(mime, att.originalName)) {
      const textContent = att.buffer.toString('utf8').slice(0, 60000);
      textChunks.push(
        `\n[Nội dung tệp: ${att.originalName}]\n\`\`\`\n${textContent}\n\`\`\``
      );
    } else if (mime === 'application/pdf') {
      mediaParts.push({
        type: 'file',
        file: {
          filename: att.originalName,
          file_data: `data:${mime};base64,${att.buffer.toString('base64')}`,
        },
      });
    } else {
      textChunks.push(
        `\n[Người dùng đã đính kèm tệp nhị phân: ${att.originalName} (${mime}, ${att.size} bytes)]`
      );
    }
  }

  const messages: Array<{
    role: 'system' | 'user' | 'assistant';
    content: string | OpenRouterContentPart[];
  }> = [
    { role: 'system', content: SYSTEM_INSTRUCTION },
    ...history.slice(-10).map((turn) => ({
      role: (turn.role === 'model' ? 'assistant' : 'user') as 'assistant' | 'user',
      content: turn.text,
    })),
  ];

  if (mediaParts.length > 0) {
    messages.push({
      role: 'user',
      content: [{ type: 'text', text: textChunks.join('\n') }, ...mediaParts],
    });
  } else {
    messages.push({
      role: 'user',
      content: textChunks.join('\n'),
    });
  }

  const orController = new AbortController();
  const orTimer = setTimeout(() => orController.abort(), 18000);
  let response: Response;
  let data: {
    model?: string;
    choices?: Array<{ message?: { content?: string | null } }>;
    error?: { message?: string; code?: number | string };
  } = {};
  try {
    response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${openRouterKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': process.env.APP_URL || 'https://ainawyin.app',
        'X-Title': 'AiNawyin',
      },
      body: JSON.stringify({
        model: effectiveModel,
        messages,
        temperature: 0.7,
        max_tokens: 4096,
      }),
      signal: orController.signal,
    });

    data = (await response.json().catch(() => ({}))) as typeof data;
  } finally {
    clearTimeout(orTimer);
  }

  if (!response.ok) {
    const errMessage =
      data.error?.message || `OpenRouter API HTTP ${response.status}`;
    if (
      response.status === 429 ||
      response.status === 503 ||
      response.status === 402 ||
      isQuotaOrTransientError(errMessage)
    ) {
      throw new AiModelError(errMessage, 'QUOTA_OR_UNAVAILABLE', true);
    }
    throw new AiModelError(errMessage, 'UPSTREAM_ERROR', true);
  }

  const rawText = data.choices?.[0]?.message?.content;
  if (!rawText || !rawText.trim()) {
    throw new AiModelError(
      'OpenRouter chưa trả về nội dung phản hồi. Hãy thử lại hoặc đổi model khác.',
      'QUOTA_OR_UNAVAILABLE',
      true
    );
  }

  const resolvedModel = data.model || effectiveModel;
  return {
    text: cleanReasoningTags(rawText),
    actualModelId: resolvedModel,
    switchedNote,
  };
}

function formatOpenRouterBadge(actualModelId: string, requestedId: OpenRouterModelId): string {
  if (MODEL_LABELS[actualModelId]) return MODEL_LABELS[actualModelId];
  if (requestedId === 'openrouter/free') {
    const short = actualModelId.split('/').pop()?.replace(':free', '') || actualModelId;
    return `OpenRouter · ${short}`;
  }
  return MODEL_LABELS[requestedId] || `OpenRouter · ${actualModelId}`;
}

function formatPollinationsBadge(rawModelId: string): string {
  const short = rawModelId.includes('/')
    ? rawModelId.split('/').slice(1).join('/')
    : rawModelId;
  return `Pollinations · ${short}`;
}

async function callPollinationsChatModel(
  rawModelId: string,
  prompt: string,
  history: ConversationTurn[],
  attachments: UploadedAttachment[]
): Promise<{ text: string; actualModelId: string }> {
  const apiKey = getPollinationsApiKey();
  if (!apiKey) {
    throw new AiModelError(
      'Chưa cấu hình POLLINATIONS_API_KEY trên máy chủ.',
      'KEY_MISSING',
      true
    );
  }

  const normalizedAtts = attachments.map((att) => ({
    att,
    mime: resolveMimeType(att.mimeType, att.originalName),
  }));

  const hasImage = normalizedAtts.some((item) => item.mime.startsWith('image/'));
  const textChunks: string[] = [];
  if (prompt.trim()) {
    textChunks.push(prompt.trim());
  } else if (hasImage) {
    textChunks.push('Hãy mô tả và phân tích chi tiết hình ảnh tôi vừa gửi.');
  } else {
    textChunks.push('Hãy đọc và phân tích chi tiết nội dung tệp đính kèm tôi vừa gửi.');
  }

  const imageBlocks: Array<{ type: 'image_url'; image_url: { url: string } }> = [];
  const skippedBinaryNames: string[] = [];

  for (const { att, mime } of normalizedAtts) {
    if (mime.startsWith('image/')) {
      imageBlocks.push({
        type: 'image_url',
        image_url: {
          url: `data:${mime};base64,${att.buffer.toString('base64')}`,
        },
      });
    } else if (isTextLikeFile(mime, att.originalName)) {
      const textContent = att.buffer.toString('utf8').slice(0, 60000);
      textChunks.push(
        `\n[Nội dung tệp: ${att.originalName}]\n\`\`\`\n${textContent}\n\`\`\``
      );
    } else {
      skippedBinaryNames.push(`${att.originalName} (${mime})`);
    }
  }

  if (
    skippedBinaryNames.length > 0 &&
    imageBlocks.length === 0 &&
    !prompt.trim() &&
    skippedBinaryNames.length === normalizedAtts.length
  ) {
    throw new AiModelError(
      `Model Pollinations (${rawModelId}) chưa hỗ trợ đọc trực tiếp tệp video/PDF (${skippedBinaryNames.join(', ')}). Hãy chuyển sang OpenRouter · Muse Ember 1.1 hoặc Gemini!`,
      'UNSUPPORTED_ATTACHMENT',
      true
    );
  }

  if (skippedBinaryNames.length > 0) {
    textChunks.push(
      `\n[Lưu ý cho trợ lý: Người dùng có đính kèm tệp (${skippedBinaryNames.join(', ')}). Hãy trả lời phần văn bản/ảnh hiện có và gợi ý dùng OpenRouter · Muse Ember 1.1 hoặc Gemini nếu cần đọc trực tiếp video/PDF.]`
    );
  }

  const messages: Array<{
    role: 'system' | 'user' | 'assistant';
    content:
      | string
      | Array<
          | { type: 'text'; text: string }
          | { type: 'image_url'; image_url: { url: string } }
        >;
  }> = [
    { role: 'system', content: SYSTEM_INSTRUCTION },
    ...history.slice(-10).map((turn) => ({
      role: (turn.role === 'model' ? 'assistant' : 'user') as 'assistant' | 'user',
      content: turn.text,
    })),
  ];

  if (imageBlocks.length > 0) {
    messages.push({
      role: 'user',
      content: [{ type: 'text', text: textChunks.join('\n') }, ...imageBlocks],
    });
  } else {
    messages.push({
      role: 'user',
      content: textChunks.join('\n'),
    });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  let response: Response;
  let data: {
    model?: string;
    choices?: Array<{ message?: { content?: string | null } }>;
    error?: { message?: string };
  } = {};
  try {
    response = await fetch('https://gen.pollinations.ai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: rawModelId,
        messages,
        temperature: 0.7,
        max_tokens: 4096,
      }),
      signal: controller.signal,
    });
    data = (await response.json().catch(() => ({}))) as typeof data;
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    const errMsg = data.error?.message || `Pollinations API HTTP ${response.status}`;
    if (
      response.status === 402 ||
      response.status === 429 ||
      response.status === 503 ||
      isQuotaOrTransientError(errMsg)
    ) {
      throw new AiModelError(errMsg, 'QUOTA_OR_UNAVAILABLE', true);
    }
    throw new AiModelError(errMsg, 'UPSTREAM_ERROR', true);
  }

  const rawText = data.choices?.[0]?.message?.content;
  if (!rawText || !rawText.trim()) {
    throw new AiModelError(
      `Model Pollinations (${rawModelId}) chưa trả về nội dung phản hồi.`,
      'QUOTA_OR_UNAVAILABLE',
      true
    );
  }

  return {
    text: cleanReasoningTags(rawText),
    actualModelId: data.model || rawModelId,
  };
}

async function callOpenAICompatibleGatewayChat(params: {
  providerName: string;
  envName: string;
  baseUrl: string;
  apiKey: string | null;
  rawModelId: string;
  prompt: string;
  history: ConversationTurn[];
  attachments: UploadedAttachment[];
  supportsImageInput: boolean;
  lowBalanceMessage?: string;
  timeoutMs?: number;
}): Promise<{ text: string; actualModelId: string }> {
  if (!params.apiKey) {
    throw new AiModelError(
      `Chưa cấu hình ${params.envName} trên máy chủ.`,
      'KEY_MISSING',
      true
    );
  }

  const normalizedAtts = params.attachments.map((att) => ({
    att,
    mime: resolveMimeType(att.mimeType, att.originalName),
  }));

  const textChunks: string[] = [];
  if (params.prompt.trim()) {
    textChunks.push(params.prompt.trim());
  } else {
    textChunks.push('Hãy phân tích chi tiết nội dung ảnh hoặc tệp đính kèm tôi vừa gửi.');
  }

  const imageBlocks: Array<{ type: 'image_url'; image_url: { url: string } }> = [];
  const skippedBinaryNames: string[] = [];

  for (const { att, mime } of normalizedAtts) {
    if (params.supportsImageInput && mime.startsWith('image/')) {
      imageBlocks.push({
        type: 'image_url',
        image_url: {
          url: `data:${mime};base64,${att.buffer.toString('base64')}`,
        },
      });
    } else if (isTextLikeFile(mime, att.originalName)) {
      const textContent = att.buffer.toString('utf8').slice(0, 60000);
      textChunks.push(`\n[Nội dung tệp: ${att.originalName}]\n\`\`\`\n${textContent}\n\`\`\``);
    } else {
      skippedBinaryNames.push(`${att.originalName} (${mime})`);
    }
  }

  if (
    skippedBinaryNames.length > 0 &&
    imageBlocks.length === 0 &&
    !params.prompt.trim() &&
    skippedBinaryNames.length === normalizedAtts.length
  ) {
    throw new AiModelError(
      `Model ${params.providerName} (${params.rawModelId}) chưa hỗ trợ đọc trực tiếp tệp (${skippedBinaryNames.join(', ')}). Hãy chuyển sang OpenRouter · Muse Ember 1.1 hoặc Gemini!`,
      'UNSUPPORTED_ATTACHMENT',
      true
    );
  }

  if (skippedBinaryNames.length > 0) {
    textChunks.push(
      `\n[Lưu ý cho trợ lý: Người dùng có đính kèm tệp (${skippedBinaryNames.join(', ')}). Hãy trả lời phần văn bản/ảnh hiện có.]`
    );
  }

  const messages: Array<{
    role: 'system' | 'user' | 'assistant';
    content:
      | string
      | Array<
          | { type: 'text'; text: string }
          | { type: 'image_url'; image_url: { url: string } }
        >;
  }> = [
    { role: 'system', content: SYSTEM_INSTRUCTION },
    ...params.history.slice(-10).map((turn) => ({
      role: (turn.role === 'model' ? 'assistant' : 'user') as 'assistant' | 'user',
      content: turn.text,
    })),
  ];

  if (imageBlocks.length > 0) {
    messages.push({
      role: 'user',
      content: [{ type: 'text', text: textChunks.join('\n') }, ...imageBlocks],
    });
  } else {
    messages.push({
      role: 'user',
      content: textChunks.join('\n'),
    });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), params.timeoutMs ?? 28000);
  let response: Response;
  let data: {
    model?: string;
    message?: string;
    choices?: Array<{
      message?: {
        content?: string | null;
        reasoning_content?: string | null;
        reasoning?: string | null;
      };
    }>;
    error?: { message?: string; code?: number | string; data?: { kind?: string } };
  } = {};
  try {
    response = await fetch(`${params.baseUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${params.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: params.rawModelId,
        messages,
        max_tokens: 4096,
      }),
      signal: controller.signal,
    });
    data = (await response.json().catch(() => ({}))) as typeof data;
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    const rawMsg =
      data.error?.message || data.message || `${params.providerName} HTTP ${response.status}`;
    const lower = rawMsg.toLowerCase();
    if (
      response.status === 402 ||
      (response.status === 403 &&
        (lower.includes('fund') || lower.includes('credit') || lower.includes('balance'))) ||
      lower.includes('insufficient') ||
      lower.includes('run out of funds') ||
      lower.includes('tokens_exhausted') ||
      lower.includes('plan_tokens_used') ||
      data.error?.data?.kind === 'err_insufficent_credits'
    ) {
      throw new AiModelError(
        params.lowBalanceMessage ||
          `Model ${params.providerName} (${params.rawModelId}) hiện hết số dư/credit hoặc yêu cầu gói trả phí. Bạn hãy chuyển sang model miễn phí hoặc chế độ Tự động bên dưới!`,
        'QUOTA_OR_UNAVAILABLE',
        true
      );
    }
    if (
      response.status === 404 ||
      response.status === 429 ||
      response.status === 502 ||
      response.status === 503 ||
      isQuotaOrTransientError(rawMsg)
    ) {
      throw new AiModelError(rawMsg, 'QUOTA_OR_UNAVAILABLE', true);
    }
    throw new AiModelError(rawMsg, 'UPSTREAM_ERROR', true);
  }

  const msgObj = data.choices?.[0]?.message;
  const rawText = msgObj?.content?.trim()
    ? msgObj.content
    : msgObj?.reasoning_content?.trim()
      ? msgObj.reasoning_content
      : msgObj?.reasoning || '';

  if (!rawText || !rawText.trim()) {
    throw new AiModelError(
      `Model ${params.providerName} (${params.rawModelId}) chưa trả về nội dung phản hồi.`,
      'QUOTA_OR_UNAVAILABLE',
      true
    );
  }

  return {
    text: cleanReasoningTags(rawText),
    actualModelId: data.model || params.rawModelId,
  };
}

async function callAnyModelChatModel(
  rawModelId: string,
  prompt: string,
  history: ConversationTurn[],
  attachments: UploadedAttachment[]
): Promise<{ text: string; actualModelId: string }> {
  return callOpenAICompatibleGatewayChat({
    providerName: 'AnyModel',
    envName: 'ANYMODEL_API_KEY',
    baseUrl: getAnyModelBaseUrl(),
    apiKey: getAnyModelApiKey(),
    rawModelId,
    prompt,
    history,
    attachments,
    supportsImageInput: true,
    lowBalanceMessage: `Model AnyModel (${rawModelId}) vượt quá số dư token hiện có. Hãy thử chọn am/free hoặc chế độ Tự động!`,
  });
}

async function callFreeModelChatModel(
  rawModelId: string,
  prompt: string,
  history: ConversationTurn[],
  attachments: UploadedAttachment[]
): Promise<{ text: string; actualModelId: string }> {
  return callOpenAICompatibleGatewayChat({
    providerName: 'FreeModel',
    envName: 'FREEMODEL_API_KEY',
    baseUrl: getFreeModelBaseUrl(),
    apiKey: getFreeModelApiKey(),
    rawModelId,
    prompt,
    history,
    attachments,
    supportsImageInput: rawModelId !== 'glm-5.3-flash',
    lowBalanceMessage: `Model FreeModel (${rawModelId}) đã dùng hết lượt miễn phí trong tháng hoặc cần gói trả phí.`,
  });
}

async function callLlmFluxChatModel(
  rawModelId: string,
  prompt: string,
  history: ConversationTurn[],
  attachments: UploadedAttachment[]
): Promise<{ text: string; actualModelId: string }> {
  return callOpenAICompatibleGatewayChat({
    providerName: 'LLMFlux',
    envName: 'LLMFLUX_API_KEY',
    baseUrl: getLlmFluxBaseUrl(),
    apiKey: getLlmFluxApiKey(),
    rawModelId,
    prompt,
    history,
    attachments,
    supportsImageInput: true,
  });
}

async function callAimlChatModel(
  rawModelId: string,
  prompt: string,
  history: ConversationTurn[],
  attachments: UploadedAttachment[]
): Promise<{ text: string; actualModelId: string }> {
  return callOpenAICompatibleGatewayChat({
    providerName: 'AIML API',
    envName: 'AIML_API_KEY',
    baseUrl: getAimlBaseUrl(),
    apiKey: getAimlApiKey(),
    rawModelId,
    prompt,
    history,
    attachments,
    supportsImageInput: true,
    lowBalanceMessage: `Tài khoản AIML API (${rawModelId}) đã hết số dư (out of funds). Vui lòng nạp thêm tại aimlapi.com/app/billing hoặc chọn chế độ Tự động bên dưới!`,
  });
}

async function callXplChatModel(
  rawModelId: string,
  prompt: string,
  history: ConversationTurn[],
  attachments: UploadedAttachment[]
): Promise<{ text: string; actualModelId: string }> {
  const apiKey = getXplApiKey();
  if (!apiKey) {
    throw new AiModelError(
      'Chưa cấu hình XPL_API_KEY trên máy chủ.',
      'KEY_MISSING',
      true
    );
  }

  const normalizedAtts = attachments.map((att) => ({
    att,
    mime: resolveMimeType(att.mimeType, att.originalName),
  }));

  const textChunks: string[] = [];
  if (prompt.trim()) {
    textChunks.push(prompt.trim());
  } else {
    textChunks.push('Hãy phân tích chi tiết nội dung ảnh hoặc tệp đính kèm tôi vừa gửi.');
  }

  type XplContentPart =
    | { type: 'text'; text: string }
    | { type: 'image_url'; image_url: { url: string } }
    | { type: 'file'; file: { filename: string; file_data: string } };

  const mediaParts: XplContentPart[] = [];
  for (const { att, mime } of normalizedAtts) {
    if (mime.startsWith('image/')) {
      mediaParts.push({
        type: 'image_url',
        image_url: {
          url: `data:${mime};base64,${att.buffer.toString('base64')}`,
        },
      });
    } else if (isTextLikeFile(mime, att.originalName)) {
      const content = att.buffer.toString('utf8').slice(0, 60000);
      textChunks.push(`\n[Nội dung tệp: ${att.originalName}]\n\`\`\`\n${content}\n\`\`\``);
    } else if (mime === 'application/pdf') {
      mediaParts.push({
        type: 'file',
        file: {
          filename: att.originalName,
          file_data: `data:${mime};base64,${att.buffer.toString('base64')}`,
        },
      });
    } else {
      textChunks.push(
        `\n[Người dùng đã đính kèm tệp: ${att.originalName} (${mime}, ${att.size} bytes)]`
      );
    }
  }

  const messages: Array<{
    role: 'system' | 'user' | 'assistant';
    content: string | XplContentPart[];
  }> = [
    { role: 'system', content: SYSTEM_INSTRUCTION },
    ...history.slice(-10).map((turn) => ({
      role: (turn.role === 'model' ? 'assistant' : 'user') as 'assistant' | 'user',
      content: turn.text,
    })),
  ];

  if (mediaParts.length > 0) {
    messages.push({
      role: 'user',
      content: [{ type: 'text', text: textChunks.join('\n') }, ...mediaParts],
    });
  } else {
    messages.push({
      role: 'user',
      content: textChunks.join('\n'),
    });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  let response: Response;
  let data: {
    model?: string;
    choices?: Array<{ message?: { content?: string | null } }>;
    error?: { message?: string; type?: string };
  } = {};
  try {
    response = await fetch('https://api.experientiallabs.ai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: rawModelId,
        messages,
        max_tokens: 4096,
      }),
      signal: controller.signal,
    });
    data = (await response.json().catch(() => ({}))) as typeof data;
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    const rawMsg = data.error?.message || `Experiential Labs HTTP ${response.status}`;
    if (response.status === 402 || rawMsg.toLowerCase().includes('verify with a payment')) {
      throw new AiModelError(
        'Tài khoản Experiential Labs cần xác minh thẻ ($1 tạm giữ, không trừ tiền) tại platform.experientiallabs.ai để mở khóa API. Bạn có thể chuyển sang Pollinations, Groq hoặc chế độ Tự động bên dưới!',
        'QUOTA_OR_UNAVAILABLE',
        true
      );
    }
    if (
      response.status === 429 ||
      response.status === 503 ||
      rawMsg.toLowerCase().includes('purchase') ||
      isQuotaOrTransientError(rawMsg)
    ) {
      throw new AiModelError(
        `Model Experiential Labs (${rawModelId}) hiện chưa được mở khóa hoặc chạm giới hạn (${rawMsg}). Bạn có thể dùng Pollinations, Groq hoặc chế độ Tự động bên dưới!`,
        'QUOTA_OR_UNAVAILABLE',
        true
      );
    }
    throw new AiModelError(rawMsg, 'UPSTREAM_ERROR', true);
  }

  const rawText = data.choices?.[0]?.message?.content;
  if (!rawText || !rawText.trim()) {
    throw new AiModelError(
      `Experiential Labs (${rawModelId}) chưa trả về nội dung phản hồi.`,
      'QUOTA_OR_UNAVAILABLE',
      true
    );
  }

  return {
    text: cleanReasoningTags(rawText),
    actualModelId: data.model || rawModelId,
  };
}

async function callBansosChatModel(
  rawModelId: string,
  prompt: string,
  history: ConversationTurn[],
  attachments: UploadedAttachment[]
): Promise<{ text: string; actualModelId: string }> {
  const apiKey = getBansosApiKey();
  if (!apiKey) {
    throw new AiModelError(
      'Chưa cấu hình BANSOS_API_KEY trên máy chủ.',
      'KEY_MISSING',
      true
    );
  }

  const normalizedAtts = attachments.map((att) => ({
    att,
    mime: resolveMimeType(att.mimeType, att.originalName),
  }));

  const textChunks: string[] = [];
  if (prompt.trim()) {
    textChunks.push(prompt.trim());
  } else {
    textChunks.push('Hãy phân tích nội dung tệp đính kèm tôi vừa gửi.');
  }

  const skippedBinaryNames: string[] = [];
  for (const { att, mime } of normalizedAtts) {
    if (isTextLikeFile(mime, att.originalName)) {
      const textContent = att.buffer.toString('utf8').slice(0, 60000);
      textChunks.push(`\n[Nội dung tệp: ${att.originalName}]\n\`\`\`\n${textContent}\n\`\`\``);
    } else {
      skippedBinaryNames.push(`${att.originalName} (${mime})`);
    }
  }

  if (
    skippedBinaryNames.length > 0 &&
    !prompt.trim() &&
    skippedBinaryNames.length === normalizedAtts.length
  ) {
    throw new AiModelError(
      `Model Bansos AI (${rawModelId}) chỉ hỗ trợ văn bản & tệp text/code (${skippedBinaryNames.join(', ')}). Hãy chuyển sang Pollinations, OpenRouter hoặc Gemini để phân tích ảnh/PDF/video!`,
      'UNSUPPORTED_ATTACHMENT',
      true
    );
  }

  if (skippedBinaryNames.length > 0) {
    textChunks.push(
      `\n[Lưu ý cho trợ lý: Người dùng có đính kèm tệp nhị phân (${skippedBinaryNames.join(', ')}). Hãy trả lời phần văn bản hiện có và gợi ý dùng Pollinations, OpenRouter hoặc Gemini nếu cần đọc ảnh/video/PDF.]`
    );
  }

  const messages = [
    { role: 'system' as const, content: SYSTEM_INSTRUCTION },
    ...history.slice(-10).map((turn) => ({
      role: (turn.role === 'model' ? 'assistant' : 'user') as 'assistant' | 'user',
      content: turn.text,
    })),
    {
      role: 'user' as const,
      content: textChunks.join('\n'),
    },
  ];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  let response: Response;
  let data: {
    model?: string;
    choices?: Array<{ message?: { content?: string | null } }>;
    error?: { message?: string; code?: string };
  } = {};
  try {
    response = await fetch(`${getBansosBaseUrl()}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: rawModelId,
        messages,
        max_tokens: 4096,
      }),
      signal: controller.signal,
    });
    data = (await response.json().catch(() => ({}))) as typeof data;
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    const errMsg = data.error?.message || `Bansos AI HTTP ${response.status}`;
    if (
      response.status === 402 ||
      response.status === 429 ||
      response.status === 503 ||
      data.error?.code === 'LX-503-QUEUE' ||
      isQuotaOrTransientError(errMsg)
    ) {
      throw new AiModelError(errMsg, 'QUOTA_OR_UNAVAILABLE', true);
    }
    throw new AiModelError(errMsg, 'UPSTREAM_ERROR', true);
  }

  const rawText = data.choices?.[0]?.message?.content;
  if (!rawText || !rawText.trim()) {
    throw new AiModelError(
      `Model Bansos AI (${rawModelId}) chưa trả về nội dung phản hồi.`,
      'QUOTA_OR_UNAVAILABLE',
      true
    );
  }

  return {
    text: cleanReasoningTags(rawText),
    actualModelId: data.model || rawModelId,
  };
}

async function callNumesChatModel(
  rawModelId: string,
  prompt: string,
  history: ConversationTurn[],
  attachments: UploadedAttachment[]
): Promise<{ text: string; actualModelId: string }> {
  const apiKey = getNumesApiKey();
  if (!apiKey) {
    throw new AiModelError(
      'Chưa cấu hình NUMES_API_KEY trên máy chủ.',
      'KEY_MISSING',
      true
    );
  }

  const normalizedAtts = attachments.map((att) => ({
    att,
    mime: resolveMimeType(att.mimeType, att.originalName),
  }));

  const textChunks: string[] = [];
  if (prompt.trim()) {
    textChunks.push(prompt.trim());
  } else {
    textChunks.push('Hãy phân tích chi tiết nội dung ảnh hoặc tệp đính kèm tôi vừa gửi.');
  }

  const imageBlocks: Array<{ type: 'image_url'; image_url: { url: string } }> = [];
  const skippedBinaryNames: string[] = [];

  for (const { att, mime } of normalizedAtts) {
    if (mime.startsWith('image/')) {
      imageBlocks.push({
        type: 'image_url',
        image_url: {
          url: `data:${mime};base64,${att.buffer.toString('base64')}`,
        },
      });
    } else if (isTextLikeFile(mime, att.originalName)) {
      const textContent = att.buffer.toString('utf8').slice(0, 60000);
      textChunks.push(`\n[Nội dung tệp: ${att.originalName}]\n\`\`\`\n${textContent}\n\`\`\``);
    } else {
      skippedBinaryNames.push(`${att.originalName} (${mime})`);
    }
  }

  if (
    skippedBinaryNames.length > 0 &&
    imageBlocks.length === 0 &&
    !prompt.trim() &&
    skippedBinaryNames.length === normalizedAtts.length
  ) {
    throw new AiModelError(
      `Model Numes AI (${rawModelId}) chưa hỗ trợ đọc trực tiếp tệp video/PDF (${skippedBinaryNames.join(', ')}). Hãy chuyển sang OpenRouter · Muse Ember 1.1 hoặc Gemini!`,
      'UNSUPPORTED_ATTACHMENT',
      true
    );
  }

  if (skippedBinaryNames.length > 0) {
    textChunks.push(
      `\n[Lưu ý cho trợ lý: Người dùng có đính kèm tệp (${skippedBinaryNames.join(', ')}). Hãy trả lời phần văn bản/ảnh hiện có.]`
    );
  }

  const messages: Array<{
    role: 'system' | 'user' | 'assistant';
    content:
      | string
      | Array<
          | { type: 'text'; text: string }
          | { type: 'image_url'; image_url: { url: string } }
        >;
  }> = [
    { role: 'system', content: SYSTEM_INSTRUCTION },
    ...history.slice(-10).map((turn) => ({
      role: (turn.role === 'model' ? 'assistant' : 'user') as 'assistant' | 'user',
      content: turn.text,
    })),
  ];

  if (imageBlocks.length > 0) {
    messages.push({
      role: 'user',
      content: [{ type: 'text', text: textChunks.join('\n') }, ...imageBlocks],
    });
  } else {
    messages.push({
      role: 'user',
      content: textChunks.join('\n'),
    });
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 25000);
  let response: Response;
  let data: {
    model?: string;
    choices?: Array<{ message?: { content?: string | null; reasoning?: string | null } }>;
    error?: { message?: string; code?: number | string };
  } = {};
  try {
    response = await fetch('https://api.numes.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: rawModelId,
        messages,
        max_tokens: 4096,
      }),
      signal: controller.signal,
    });
    data = (await response.json().catch(() => ({}))) as typeof data;
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    const rawMsg = data.error?.message || `Numes AI HTTP ${response.status}`;
    if (response.status === 402 || rawMsg.toLowerCase().includes('insufficient credits')) {
      throw new AiModelError(
        `Model Numes AI (${rawModelId}) yêu cầu tài khoản có credit. Bạn hãy chọn model miễn phí (deepseek/deepseek-v4.1-flash:free), Bansos AI, Pollinations hoặc Tự động bên dưới!`,
        'QUOTA_OR_UNAVAILABLE',
        true
      );
    }
    if (
      response.status === 429 ||
      response.status === 503 ||
      isQuotaOrTransientError(rawMsg)
    ) {
      throw new AiModelError(rawMsg, 'QUOTA_OR_UNAVAILABLE', true);
    }
    throw new AiModelError(rawMsg, 'UPSTREAM_ERROR', true);
  }

  const rawText = data.choices?.[0]?.message?.content;
  if (!rawText || !rawText.trim()) {
    throw new AiModelError(
      `Model Numes AI (${rawModelId}) chưa trả về nội dung phản hồi.`,
      'QUOTA_OR_UNAVAILABLE',
      true
    );
  }

  return {
    text: cleanReasoningTags(rawText),
    actualModelId: data.model || rawModelId,
  };
}

export async function generateChatReply(
  prompt: string,
  history: ConversationTurn[] = [],
  options: {
    model?: ChatModelId;
    attachments?: UploadedAttachment[];
  } = {}
): Promise<ChatGenerationResult> {
  const requestedModel: ChatModelId = options.model || 'auto';
  const attachments = options.attachments || [];

  // 0a. User explicitly chose a Pollinations AI model
  if (requestedModel.startsWith('pollinations:')) {
    const rawId = requestedModel.replace('pollinations:', '');
    const pollBackups = [
      rawId,
      ...['openai/gpt-5.4-nano', 'x-ai/grok-4.7', 'openai/gpt-5.4-mini'].filter(
        (m) => m !== rawId
      ),
    ];

    let lastErr: unknown;
    for (let i = 0; i < pollBackups.length; i++) {
      const candidate = pollBackups[i];
      try {
        const res = await callPollinationsChatModel(candidate, prompt, history, attachments);
        const badge = formatPollinationsBadge(candidate);
        const switchMsg =
          i > 0
            ? `${formatPollinationsBadge(rawId)} đang bận — đã tự động chuyển sang ${badge}.`
            : undefined;
        return {
          reply: res.text,
          modelUsed: badge,
          switchedNotice: switchMsg,
        };
      } catch (err) {
        lastErr = err;
        if (err instanceof AiModelError && err.code === 'UNSUPPORTED_ATTACHMENT') {
          throw err;
        }
        if (!isQuotaOrTransientError(err) && !(err instanceof AiModelError && err.code === 'QUOTA_OR_UNAVAILABLE')) {
          throw err;
        }
      }
    }

    throw lastErr instanceof AiModelError
      ? lastErr
      : new AiModelError(
          'Các model Pollinations hiện đang tạm bận hoặc chạm giới hạn. Bạn có thể chuyển sang Groq, OpenRouter hoặc chế độ Tự động.',
          'QUOTA_OR_UNAVAILABLE',
          true
        );
  }

  // 0a2. User explicitly chose a Bansos AI model
  if (requestedModel.startsWith('bansos:')) {
    const rawId = requestedModel.replace('bansos:', '');
    const bansosBackups = [
      rawId,
      ...['gemini-4-carbon', 'deepseek-v4.1-flash-1017', 'claude-fable-5.2', 'gpt-6.2-sol'].filter(
        (m) => m !== rawId
      ),
    ];
    let lastErr: unknown;
    for (let i = 0; i < bansosBackups.length; i++) {
      const candidate = bansosBackups[i];
      try {
        const res = await callBansosChatModel(candidate, prompt, history, attachments);
        const badge = `Bansos AI · ${res.actualModelId}`;
        return {
          reply: res.text,
          modelUsed: badge,
          switchedNotice:
            i > 0
              ? `Bansos AI · ${rawId} đang bận hoặc hàng đợi đầy — đã tự động chuyển sang ${badge}.`
              : undefined,
        };
      } catch (err) {
        lastErr = err;
        if (err instanceof AiModelError && err.code === 'UNSUPPORTED_ATTACHMENT') {
          throw err;
        }
        if (!isQuotaOrTransientError(err) && !(err instanceof AiModelError && err.code === 'QUOTA_OR_UNAVAILABLE')) {
          throw err;
        }
      }
    }

    throw lastErr instanceof AiModelError
      ? lastErr
      : new AiModelError(
          'Các model Bansos AI hiện đang bận hoặc chạm giới hạn hàng đợi. Bạn có thể chuyển sang Pollinations, Numes AI hoặc chế độ Tự động.',
          'QUOTA_OR_UNAVAILABLE',
          true
        );
  }

  // 0a3. User explicitly chose a Numes AI model
  if (requestedModel.startsWith('numes:')) {
    const rawId = requestedModel.replace('numes:', '');
    const isNumesFree = rawId === 'deepseek/deepseek-v4.1-flash:free' || rawId === 'amazon/ergo-1.0:free';
    const numesBackups = isNumesFree
      ? [rawId, ...['deepseek/deepseek-v4.1-flash:free', 'amazon/ergo-1.0:free'].filter((m) => m !== rawId)]
      : [rawId];

    let lastErr: unknown;
    for (let i = 0; i < numesBackups.length; i++) {
      const candidate = numesBackups[i];
      try {
        const res = await callNumesChatModel(candidate, prompt, history, attachments);
        const badge = `Numes AI · ${res.actualModelId}`;
        return {
          reply: res.text,
          modelUsed: badge,
          switchedNotice:
            i > 0
              ? `Numes AI · ${rawId} đang bận — đã tự động chuyển sang ${badge}.`
              : undefined,
        };
      } catch (err) {
        lastErr = err;
        if (err instanceof AiModelError) {
          if (err.code === 'UNSUPPORTED_ATTACHMENT' || !isNumesFree) {
            throw err;
          }
        }
        if (!isQuotaOrTransientError(err) && !(err instanceof AiModelError && err.code === 'QUOTA_OR_UNAVAILABLE')) {
          throw err;
        }
      }
    }

    throw lastErr instanceof AiModelError
      ? lastErr
      : new AiModelError(
          'Model Numes AI hiện đang bận hoặc hết hạn mức. Bạn có thể chuyển sang Bansos AI, Pollinations hoặc chế độ Tự động.',
          'QUOTA_OR_UNAVAILABLE',
          true
        );
  }

  // 0a4. User explicitly chose an AnyModel chat model
  if (requestedModel.startsWith('anymodel:')) {
    const rawId = requestedModel.replace('anymodel:', '');
    const backups = [
      rawId,
      ...['am/free', 'ds/deepseek-v4.1-flash', 'pg/gpt-6-luna'].filter((m) => m !== rawId),
    ];
    let lastErr: unknown;
    for (let i = 0; i < backups.length; i++) {
      const candidate = backups[i];
      try {
        const res = await callAnyModelChatModel(candidate, prompt, history, attachments);
        const badge = `AnyModel · ${res.actualModelId}`;
        return {
          reply: res.text,
          modelUsed: badge,
          switchedNotice:
            i > 0
              ? `AnyModel · ${rawId} đang bận — đã tự động chuyển sang ${badge}.`
              : undefined,
        };
      } catch (err) {
        lastErr = err;
        if (err instanceof AiModelError && err.code === 'UNSUPPORTED_ATTACHMENT') {
          throw err;
        }
        if (!isQuotaOrTransientError(err) && !(err instanceof AiModelError && err.code === 'QUOTA_OR_UNAVAILABLE')) {
          throw err;
        }
      }
    }
    throw lastErr instanceof AiModelError
      ? lastErr
      : new AiModelError(
          'Model AnyModel hiện đang bận hoặc hết hạn mức. Bạn hãy chuyển sang FreeModel, Pollinations hoặc Tự động.',
          'QUOTA_OR_UNAVAILABLE',
          true
        );
  }

  // 0a5. User explicitly chose a FreeModel chat model
  if (requestedModel.startsWith('freemodel:')) {
    const rawId = requestedModel.replace('freemodel:', '');
    const backups = [
      rawId,
      ...['gpt-6-luna', 'deepseek-v4.1-flash-1017', 'glm-5.3-flash'].filter((m) => m !== rawId),
    ];
    let lastErr: unknown;
    for (let i = 0; i < backups.length; i++) {
      const candidate = backups[i];
      try {
        const res = await callFreeModelChatModel(candidate, prompt, history, attachments);
        const badge = `FreeModel · ${res.actualModelId}`;
        return {
          reply: res.text,
          modelUsed: badge,
          switchedNotice:
            i > 0
              ? `FreeModel · ${rawId} đang bận — đã tự động chuyển sang ${badge}.`
              : undefined,
        };
      } catch (err) {
        lastErr = err;
        if (err instanceof AiModelError && err.code === 'UNSUPPORTED_ATTACHMENT') {
          throw err;
        }
        if (!isQuotaOrTransientError(err) && !(err instanceof AiModelError && err.code === 'QUOTA_OR_UNAVAILABLE')) {
          throw err;
        }
      }
    }
    throw lastErr instanceof AiModelError
      ? lastErr
      : new AiModelError(
          'Model FreeModel hiện đang bận hoặc hết hạn mức. Bạn hãy chuyển sang AnyModel, Pollinations hoặc Tự động.',
          'QUOTA_OR_UNAVAILABLE',
          true
        );
  }

  // 0a6. User explicitly chose an LLMFlux chat model
  if (requestedModel.startsWith('llmflux:')) {
    const rawId = requestedModel.replace('llmflux:', '');
    const backups = [rawId, ...['auto', 'gpt-6-luna'].filter((m) => m !== rawId)];
    let lastErr: unknown;
    for (let i = 0; i < backups.length; i++) {
      const candidate = backups[i];
      try {
        const res = await callLlmFluxChatModel(candidate, prompt, history, attachments);
        const badge = `LLMFlux · ${res.actualModelId}`;
        return {
          reply: res.text,
          modelUsed: badge,
          switchedNotice:
            i > 0
              ? `LLMFlux · ${rawId} đang bận hoặc không khả dụng — đã tự động chuyển sang ${badge}.`
              : undefined,
        };
      } catch (err) {
        lastErr = err;
        if (err instanceof AiModelError && err.code === 'UNSUPPORTED_ATTACHMENT') {
          throw err;
        }
        if (!isQuotaOrTransientError(err) && !(err instanceof AiModelError && err.code === 'QUOTA_OR_UNAVAILABLE')) {
          throw err;
        }
      }
    }
    throw lastErr instanceof AiModelError
      ? lastErr
      : new AiModelError(
          'Model LLMFlux hiện đang bận hoặc chạm giới hạn RPM. Bạn hãy chuyển sang AnyModel, FreeModel hoặc Tự động.',
          'QUOTA_OR_UNAVAILABLE',
          true
        );
  }

  // 0a7. User explicitly chose an AIML API chat model
  if (requestedModel.startsWith('aiml:')) {
    const rawId = requestedModel.replace('aiml:', '');
    const res = await callAimlChatModel(rawId, prompt, history, attachments);
    return {
      reply: res.text,
      modelUsed: `AIML API · ${res.actualModelId}`,
    };
  }

  // 0b. User explicitly chose an Experiential Labs model
  if (requestedModel.startsWith('xpl:')) {
    const rawId = requestedModel.replace('xpl:', '');
    const res = await callXplChatModel(rawId, prompt, history, attachments);
    return {
      reply: res.text,
      modelUsed: `Experiential Labs · ${rawId}`,
    };
  }

  // 1. User explicitly chose an OpenRouter model
  if (requestedModel.startsWith('openrouter:')) {
    const orId = requestedModel.replace('openrouter:', '') as OpenRouterModelId;
    const orChain: OpenRouterModelId[] = [
      orId,
      ...(
        [
          'meta/muse-ember-1.1:free',
          'nvidia/nemotron-3.5-super-vl:free',
          'openrouter/free',
        ] as OpenRouterModelId[]
      ).filter((m) => m !== orId),
    ];

    let lastErr: unknown;
    for (let i = 0; i < orChain.length; i++) {
      const candidate = orChain[i];
      try {
        const res = await callOpenRouterModel(candidate, prompt, history, attachments);
        const badge = formatOpenRouterBadge(res.actualModelId, candidate);
        const switchMsg =
          i > 0
            ? `${MODEL_LABELS[orId] || orId} đang chạm giới hạn — đã tự động chuyển sang ${badge}.`
            : res.switchedNote;
        return {
          reply: res.text,
          modelUsed: badge,
          switchedNotice: switchMsg,
        };
      } catch (err) {
        lastErr = err;
        if (!isQuotaOrTransientError(err)) {
          throw err;
        }
      }
    }

    throw lastErr instanceof AiModelError
      ? lastErr
      : new AiModelError(
          'Các model OpenRouter hiện đang chạm giới hạn hoặc bận. Bạn có thể chuyển sang Pollinations, Groq hoặc chế độ Tự động.',
          'QUOTA_OR_UNAVAILABLE',
          true
        );
  }

  // 2. User explicitly chose a Groq model
  if (requestedModel.startsWith('groq:')) {
    const groqId = requestedModel.replace('groq:', '') as
      | 'qwen/qwen3.8-27b'
      | 'openai/gpt-oss-120b';
    try {
      const res = await callGroqModel(groqId, prompt, history, attachments);
      return {
        reply: res.text,
        modelUsed: MODEL_LABELS[res.actualModelId] || res.actualModelId,
        switchedNotice: res.autoVisionNote,
      };
    } catch (err) {
      if (err instanceof AiModelError && err.code === 'UNSUPPORTED_ATTACHMENT') {
        throw err;
      }
      if (isQuotaOrTransientError(err)) {
        const backupId: 'qwen/qwen3.8-27b' | 'openai/gpt-oss-120b' =
          groqId === 'qwen/qwen3.8-27b' ? 'openai/gpt-oss-120b' : 'qwen/qwen3.8-27b';
        try {
          const backupRes = await callGroqModel(backupId, prompt, history, attachments);
          return {
            reply: backupRes.text,
            modelUsed: MODEL_LABELS[backupRes.actualModelId] || backupRes.actualModelId,
            switchedNotice: `${MODEL_LABELS[groqId]} đang bận hoặc chạm giới hạn — đã tự động chuyển sang ${MODEL_LABELS[backupRes.actualModelId]}.`,
          };
        } catch (backupErr) {
          if (backupErr instanceof AiModelError && backupErr.code === 'UNSUPPORTED_ATTACHMENT') {
            throw backupErr;
          }
          throw new AiModelError(
            'Các model Groq hiện đang chạm giới hạn hoặc quá tải. Bạn có thể chuyển sang Pollinations, OpenRouter hoặc Gemini bên dưới.',
            'QUOTA_OR_UNAVAILABLE',
            true
          );
        }
      }
      throw err instanceof Error ? err : new Error('GROQ_ERROR');
    }
  }

  // 3. User explicitly chose a specific Gemini model
  if (requestedModel === 'gemini-4-hydrogen' || requestedModel === 'gemini-3.1-flash-lite') {
    try {
      const reply = await callGeminiModel(requestedModel, prompt, history, attachments);
      return {
        reply,
        modelUsed: MODEL_LABELS[requestedModel],
      };
    } catch (err) {
      if (err instanceof AiModelError) throw err;
      if (isQuotaOrTransientError(err)) {
        throw new AiModelError(
          `Model ${MODEL_LABELS[requestedModel]} đã hết hạn mức miễn phí hoặc đang quá tải. Hãy bấm nút chuyển sang Pollinations / Groq / OpenRouter hoặc chọn chế độ Tự động bên dưới!`,
          'QUOTA_OR_UNAVAILABLE',
          true
        );
      }
      throw err instanceof Error ? err : new Error('GEMINI_ERROR');
    }
  }

  // 4. 'auto' mode: Gemini -> Pollinations (when compatible with attachments) -> Groq -> OpenRouter -> Experiential Labs
  let fallbackReason = '';
  if (getGeminiApiKey()) {
    const geminiChain: Array<'gemini-4-hydrogen' | 'gemini-3.1-flash-lite'> = [
      'gemini-4-hydrogen',
      'gemini-3.1-flash-lite',
    ];
    for (const model of geminiChain) {
      try {
        const reply = await callGeminiModel(model, prompt, history, attachments);
        return {
          reply,
          modelUsed: MODEL_LABELS[model],
          switchedNotice:
            model === 'gemini-3.1-flash-lite'
              ? 'Gemini 4 Hydrogen đang quá tải — đã tự động chuyển sang Gemini 3.1 Flash Lite.'
              : undefined,
        };
      } catch (err) {
        if (!isQuotaOrTransientError(err)) {
          throw err;
        }
        fallbackReason = 'Model Gemini đã hết lượt miễn phí hoặc đang quá tải';
      }
    }
  } else {
    fallbackReason = 'Chưa cấu hình GEMINI_API_KEY';
  }

  // Check if attachments contain non-image binary files (video/PDF) that only OpenRouter/Gemini/XPL-PDF support
  const hasBinaryForOpenRouter = attachments.some((att) => {
    const mime = resolveMimeType(att.mimeType, att.originalName);
    return !mime.startsWith('image/') && !isTextLikeFile(mime, att.originalName);
  });

  const hasImageAttachments = attachments.some((att) => {
    const mime = resolveMimeType(att.mimeType, att.originalName);
    return mime.startsWith('image/');
  });

  if (getPollinationsApiKey() && !hasBinaryForOpenRouter) {
    const pollOrder = ['openai/gpt-5.4-nano', 'x-ai/grok-4.7'];
    for (const pollId of pollOrder) {
      try {
        const res = await callPollinationsChatModel(pollId, prompt, history, attachments);
        const label = formatPollinationsBadge(pollId);
        return {
          reply: res.text,
          modelUsed: label,
          switchedNotice:
            fallbackReason && fallbackReason !== 'Chưa cấu hình GEMINI_API_KEY'
              ? `${fallbackReason} — hệ thống đã tự động chuyển sang ${label}.`
              : undefined,
        };
      } catch (err) {
        if (err instanceof AiModelError && err.code === 'UNSUPPORTED_ATTACHMENT') {
          break;
        }
        if (!isQuotaOrTransientError(err) && !(err instanceof AiModelError && err.code === 'QUOTA_OR_UNAVAILABLE')) {
          throw err;
        }
        fallbackReason = 'Pollinations AI hiện đang bận hoặc chạm giới hạn';
      }
    }
  }

  if (getAnyModelApiKey() && !hasBinaryForOpenRouter) {
    for (const amId of ['am/free', 'ds/deepseek-v4.1-flash']) {
      try {
        const res = await callAnyModelChatModel(amId, prompt, history, attachments);
        const label = `AnyModel · ${res.actualModelId}`;
        return {
          reply: res.text,
          modelUsed: label,
          switchedNotice:
            fallbackReason && fallbackReason !== 'Chưa cấu hình GEMINI_API_KEY'
              ? `${fallbackReason} — hệ thống đã tự động chuyển sang ${label}.`
              : undefined,
        };
      } catch (err) {
        if (err instanceof AiModelError && err.code === 'UNSUPPORTED_ATTACHMENT') {
          break;
        }
        if (!isQuotaOrTransientError(err) && !(err instanceof AiModelError && err.code === 'QUOTA_OR_UNAVAILABLE')) {
          throw err;
        }
        fallbackReason = 'AnyModel hiện đang bận hoặc chạm giới hạn';
      }
    }
  }

  if (getFreeModelApiKey() && !hasBinaryForOpenRouter) {
    for (const fmId of ['gpt-6-luna', 'deepseek-v4.1-flash-1017']) {
      try {
        const res = await callFreeModelChatModel(fmId, prompt, history, attachments);
        const label = `FreeModel · ${res.actualModelId}`;
        return {
          reply: res.text,
          modelUsed: label,
          switchedNotice:
            fallbackReason && fallbackReason !== 'Chưa cấu hình GEMINI_API_KEY'
              ? `${fallbackReason} — hệ thống đã tự động chuyển sang ${label}.`
              : undefined,
        };
      } catch (err) {
        if (err instanceof AiModelError && err.code === 'UNSUPPORTED_ATTACHMENT') {
          break;
        }
        if (!isQuotaOrTransientError(err) && !(err instanceof AiModelError && err.code === 'QUOTA_OR_UNAVAILABLE')) {
          throw err;
        }
        fallbackReason = 'FreeModel hiện đang bận hoặc chạm giới hạn';
      }
    }
  }

  if (getBansosApiKey() && !hasBinaryForOpenRouter && !hasImageAttachments) {
    for (const bansosId of ['gemini-4-carbon', 'deepseek-v4.1-flash-1017', 'claude-fable-5.2']) {
      try {
        const res = await callBansosChatModel(bansosId, prompt, history, attachments);
        const label = `Bansos AI · ${res.actualModelId}`;
        return {
          reply: res.text,
          modelUsed: label,
          switchedNotice:
            fallbackReason && fallbackReason !== 'Chưa cấu hình GEMINI_API_KEY'
              ? `${fallbackReason} — hệ thống đã tự động chuyển sang ${label}.`
              : undefined,
        };
      } catch (err) {
        if (err instanceof AiModelError && err.code === 'UNSUPPORTED_ATTACHMENT') {
          break;
        }
        if (!isQuotaOrTransientError(err) && !(err instanceof AiModelError && err.code === 'QUOTA_OR_UNAVAILABLE')) {
          throw err;
        }
        fallbackReason = 'Bansos AI hiện đang bận hoặc hàng đợi đầy';
      }
    }
  }

  if (getNumesApiKey() && !hasBinaryForOpenRouter && !hasImageAttachments) {
    for (const numesId of ['deepseek/deepseek-v4.1-flash:free']) {
      try {
        const res = await callNumesChatModel(numesId, prompt, history, attachments);
        const label = `Numes AI · ${res.actualModelId}`;
        return {
          reply: res.text,
          modelUsed: label,
          switchedNotice:
            fallbackReason && fallbackReason !== 'Chưa cấu hình GEMINI_API_KEY'
              ? `${fallbackReason} — hệ thống đã tự động chuyển sang ${label}.`
              : undefined,
        };
      } catch (err) {
        if (err instanceof AiModelError && err.code === 'UNSUPPORTED_ATTACHMENT') {
          break;
        }
        if (!isQuotaOrTransientError(err) && !(err instanceof AiModelError && err.code === 'QUOTA_OR_UNAVAILABLE')) {
          throw err;
        }
        fallbackReason = 'Numes AI hiện đang bận hoặc chạm giới hạn';
      }
    }
  }

  if (getLlmFluxApiKey() && !hasBinaryForOpenRouter && !hasImageAttachments) {
    for (const fluxId of ['auto', 'gpt-6-luna']) {
      try {
        const res = await callLlmFluxChatModel(fluxId, prompt, history, attachments);
        const label = `LLMFlux · ${res.actualModelId}`;
        return {
          reply: res.text,
          modelUsed: label,
          switchedNotice:
            fallbackReason && fallbackReason !== 'Chưa cấu hình GEMINI_API_KEY'
              ? `${fallbackReason} — hệ thống đã tự động chuyển sang ${label}.`
              : undefined,
        };
      } catch (err) {
        if (err instanceof AiModelError && err.code === 'UNSUPPORTED_ATTACHMENT') {
          break;
        }
        if (!isQuotaOrTransientError(err) && !(err instanceof AiModelError && err.code === 'QUOTA_OR_UNAVAILABLE')) {
          throw err;
        }
        fallbackReason = 'LLMFlux hiện đang bận hoặc chạm giới hạn RPM';
      }
    }
  }

  if (getGroqApiKey() && !hasBinaryForOpenRouter) {
    const groqOrder: Array<'qwen/qwen3.8-27b' | 'openai/gpt-oss-120b'> = [
      'qwen/qwen3.8-27b',
      'openai/gpt-oss-120b',
    ];
    for (const groqId of groqOrder) {
      try {
        const res = await callGroqModel(groqId, prompt, history, attachments);
        const label = MODEL_LABELS[res.actualModelId] || res.actualModelId;
        return {
          reply: res.text,
          modelUsed: label,
          switchedNotice:
            fallbackReason && fallbackReason !== 'Chưa cấu hình GEMINI_API_KEY'
              ? `${fallbackReason} — hệ thống đã tự động chuyển sang ${label}.`
              : undefined,
        };
      } catch (err) {
        if (err instanceof AiModelError && err.code === 'UNSUPPORTED_ATTACHMENT') {
          break;
        }
        if (!isQuotaOrTransientError(err)) {
          throw err;
        }
        fallbackReason = 'Gemini, Pollinations và Groq hiện đang quá tải hoặc hết hạn mức miễn phí';
      }
    }
  }

  // Fallback to OpenRouter (also supports video/PDF/images!)
  if (getOpenRouterApiKey()) {
    const orChain: OpenRouterModelId[] = [
      'meta/muse-ember-1.1:free',
      'nvidia/nemotron-3.5-super-vl:free',
      'openrouter/free',
    ];
    for (const orId of orChain) {
      try {
        const res = await callOpenRouterModel(orId, prompt, history, attachments);
        const label = formatOpenRouterBadge(res.actualModelId, orId);
        return {
          reply: res.text,
          modelUsed: label,
          switchedNotice:
            fallbackReason && fallbackReason !== 'Chưa cấu hình GEMINI_API_KEY'
              ? `${fallbackReason} — hệ thống đã tự động chuyển sang ${label}.`
              : undefined,
        };
      } catch (err) {
        if (!isQuotaOrTransientError(err)) {
          throw err;
        }
      }
    }
  }

  // Final fallback to Experiential Labs
  if (getXplApiKey()) {
    for (const xplId of ['qwen3-8b', 'gpt-5.4-nano']) {
      try {
        const res = await callXplChatModel(xplId, prompt, history, attachments);
        const label = `Experiential Labs · ${xplId}`;
        return {
          reply: res.text,
          modelUsed: label,
          switchedNotice: `${fallbackReason} — hệ thống đã tự động chuyển sang ${label}.`,
        };
      } catch {
        // try next
      }
    }
  }

  throw new AiModelError(
    'Tất cả model (Gemini, Pollinations, Groq, OpenRouter & Experiential Labs) hiện đang hết hạn mức hoặc tạm bận. Vui lòng thử lại sau ít phút (lượt dùng của bạn chưa bị trừ).',
    'QUOTA_OR_UNAVAILABLE',
    true
  );
}

export interface ImageGenerationResult {
  imageUrl: string;
  modelUsed: string;
  switchedNotice?: string;
}

const IMAGE_MODEL_LABELS: Record<string, string> = {
  'hf:black-forest-labs/FLUX.1-schnell': 'Hugging Face · FLUX.1-schnell',
  'google/gemini-3.1-flash-lite-image': 'OpenRouter · Gemini 3.1 Flash Lite Image',
  'google/gemini-2.5-flash-image': 'OpenRouter · Gemini 2.5 Flash Image',
  'google/gemini-nano-banana-3': 'OpenRouter · Nano Banana 3',
  'openai/gpt-5-image': 'OpenRouter · GPT-5 Image',
  'deepai:text2img': 'DeepAI · Text2Img',
  'groq:openai/gpt-oss-120b-svg': 'Groq · GPT OSS 120B (SVG AI)',
  'openrouter:free-svg': 'OpenRouter · Free Chat (SVG AI)',
  'gemini-4-hydrogen-svg': 'Gemini 4 Hydrogen (SVG AI)',
};

const SVG_SYSTEM_INSTRUCTION = `You are a master vector illustrator. Output ONLY one complete, standalone, visually rich SVG illustration (starting directly with <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" width="800" height="600"> and ending with </svg>).
Rules:
- Use layered background, atmospheric lighting, <defs> gradients/filters, detailed foreground characters/objects, highlights, and shadows.
- NEVER output markdown fences, explanations, external URLs, <script>, event handlers, or <foreignObject>.
- Every gradient referenced must be defined, and the illustration must contain rich visible geometry (<rect>, <circle>, <ellipse>, <path>, <polygon>).`;

function sanitizeAndEncodeSvg(rawText: string): string | null {
  const cleaned = cleanReasoningTags(rawText)
    .replace(/```(?:svg|xml|html)?/gi, '')
    .replace(/```/g, '')
    .trim();
  const match = cleaned.match(/<svg[\s\S]*?<\/svg>/i);
  if (!match) return null;

  let svg = match[0]
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(['"])[\s\S]*?\1/gi, '')
    .replace(/javascript:/gi, '');

  if (!/xmlns\s*=\s*["']http:\/\/www\.w3\.org\/2000\/svg["']/i.test(svg)) {
    svg = svg.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }

  const hasVisibleShapes = /<(circle|rect|path|polygon|ellipse|polyline|line|text)\b/i.test(svg);
  if (!hasVisibleShapes) return null;

  return `data:image/svg+xml;base64,${Buffer.from(svg, 'utf8').toString('base64')}`;
}

function extractOpenRouterImageUrl(data: unknown): string | null {
  const payload = data as {
    choices?: Array<{
      message?: {
        images?: Array<{ image_url?: { url?: string }; url?: string }>;
        content?:
          | string
          | Array<{
              type?: string;
              image_url?: { url?: string };
              url?: string;
            }>;
      };
    }>;
  };

  const msg = payload?.choices?.[0]?.message;
  if (!msg) return null;

  if (Array.isArray(msg.images)) {
    for (const img of msg.images) {
      const url = img?.image_url?.url || img?.url;
      if (typeof url === 'string' && url.trim()) return url.trim();
    }
  }

  if (Array.isArray(msg.content)) {
    for (const part of msg.content) {
      if (part?.type === 'image_url' || part?.type === 'image') {
        const url = part.image_url?.url || part.url;
        if (typeof url === 'string' && url.trim()) return url.trim();
      }
    }
  }

  if (typeof msg.content === 'string') {
    const dataUrlMatch = msg.content.match(/data:image\/[a-zA-Z0-9+.-]+;base64,[A-Za-z0-9+/=]+/);
    if (dataUrlMatch) return dataUrlMatch[0];
    const httpImgMatch = msg.content.match(/https?:\/\/[^\s)"']+\.(?:png|jpe?g|webp|gif)/i);
    if (httpImgMatch) return httpImgMatch[0];
  }

  return null;
}

function buildOpenRouterAttachmentParts(
  promptText: string,
  attachments: UploadedAttachment[]
):
  | string
  | Array<
      | { type: 'text'; text: string }
      | { type: 'image_url'; image_url: { url: string } }
      | { type: 'video_url'; video_url: { url: string } }
      | { type: 'file'; file: { filename: string; file_data: string } }
    > {
  if (attachments.length === 0) return promptText;

  type PartItem =
    | { type: 'text'; text: string }
    | { type: 'image_url'; image_url: { url: string } }
    | { type: 'video_url'; video_url: { url: string } }
    | { type: 'file'; file: { filename: string; file_data: string } };

  const textChunks = [promptText];
  const mediaParts: PartItem[] = [];

  for (const att of attachments) {
    const mime = resolveMimeType(att.mimeType, att.originalName);
    if (mime.startsWith('image/')) {
      mediaParts.push({
        type: 'image_url',
        image_url: { url: `data:${mime};base64,${att.buffer.toString('base64')}` },
      });
    } else if (mime.startsWith('video/')) {
      mediaParts.push({
        type: 'video_url',
        video_url: { url: `data:${mime};base64,${att.buffer.toString('base64')}` },
      });
    } else if (isTextLikeFile(mime, att.originalName)) {
      const content = att.buffer.toString('utf8').slice(0, 8000);
      textChunks.push(`\n[Tham chiếu tệp ${att.originalName}]\n${content}`);
    } else if (mime === 'application/pdf') {
      mediaParts.push({
        type: 'file',
        file: {
          filename: att.originalName,
          file_data: `data:${mime};base64,${att.buffer.toString('base64')}`,
        },
      });
    } else {
      textChunks.push(`\n[Tệp đính kèm: ${att.originalName} (${mime})]`);
    }
  }

  if (mediaParts.length === 0) {
    return textChunks.join('\n');
  }
  return [{ type: 'text', text: textChunks.join('\n') }, ...mediaParts];
}

async function resolveVisualPromptFromAttachments(
  basePrompt: string,
  attachments: UploadedAttachment[]
): Promise<string> {
  const effectivePrompt = resolveImageGenerationPrompt(
    basePrompt,
    attachments.map((a) => a.originalName)
  );
  if (attachments.length === 0) return effectivePrompt;

  const textSnippets: string[] = [];
  const binaryAttachments: UploadedAttachment[] = [];

  for (const att of attachments) {
    const mime = resolveMimeType(att.mimeType, att.originalName);
    if (isTextLikeFile(mime, att.originalName)) {
      textSnippets.push(
        `[Tệp ${att.originalName}]:\n${att.buffer.toString('utf8').slice(0, 4000)}`
      );
    } else {
      binaryAttachments.push(att);
    }
  }

  let visualBrief = '';
  if (binaryAttachments.length > 0) {
    const extractionPrompt =
      'Analyze the attached image(s), video(s), or PDF(s) in 3-4 concise sentences: describe main subjects, colors, lighting, composition, and visual style so an illustrator can recreate or remix them.';
    try {
      const extractTask = async (): Promise<string> => {
        if (getGeminiApiKey()) {
          return await callGeminiModel(
            'gemini-4-hydrogen',
            extractionPrompt,
            [],
            binaryAttachments
          );
        }
        const hasOnlyImagesAndText = binaryAttachments.every((a) =>
          resolveMimeType(a.mimeType, a.originalName).startsWith('image/')
        );
        if (hasOnlyImagesAndText && getGroqApiKey()) {
          const res = await callGroqModel(
            'qwen/qwen3.8-27b',
            extractionPrompt,
            [],
            binaryAttachments
          );
          return res.text;
        }
        if (getOpenRouterApiKey() && hasOnlyImagesAndText) {
          const res = await callOpenRouterModel(
            'nvidia/nemotron-3.5-super-vl:free',
            extractionPrompt,
            [],
            binaryAttachments
          );
          return res.text;
        }
        if (getPollinationsApiKey() && hasOnlyImagesAndText) {
          const res = await callPollinationsChatModel(
            'openai/gpt-5.4-nano',
            extractionPrompt,
            [],
            binaryAttachments
          );
          return res.text;
        }
        return '';
      };

      visualBrief = await Promise.race([
        extractTask(),
        new Promise<string>((resolve) => setTimeout(() => resolve(''), 8000)),
      ]);
    } catch {
      visualBrief = '';
    }
  }

  const sections = [effectivePrompt];
  if (visualBrief.trim()) {
    sections.push(`Visual reference from attached media:\n${visualBrief.trim()}`);
  } else if (binaryAttachments.length > 0) {
    sections.push(
      `Attached reference media: ${binaryAttachments.map((b) => b.originalName).join(', ')}`
    );
  }
  if (textSnippets.length > 0) {
    sections.push(`Text file references:\n${textSnippets.join('\n\n')}`);
  }
  return sections.join('\n\n');
}

async function callOpenRouterImageModel(
  modelId:
    | 'google/gemini-3.1-flash-lite-image'
    | 'google/gemini-2.5-flash-image'
    | 'google/gemini-nano-banana-3'
    | 'openai/gpt-5-image',
  prompt: string,
  attachments: UploadedAttachment[] = []
): Promise<ImageGenerationResult> {
  const openRouterKey = getOpenRouterApiKey();
  if (!openRouterKey) {
    throw new AiModelError(
      'Chưa cấu hình OPENROUTER_API_KEY trên máy chủ.',
      'KEY_MISSING',
      true
    );
  }

  const messageContent = buildOpenRouterAttachmentParts(prompt, attachments);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const resp = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${openRouterKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': process.env.APP_URL || 'https://ainawyin.app',
        'X-Title': 'AiNawyin',
      },
      body: JSON.stringify({
        model: modelId,
        modalities: ['image', 'text'],
        messages: [{ role: 'user', content: messageContent }],
      }),
      signal: controller.signal,
    });

    const data = (await resp.json().catch(() => ({}))) as {
      error?: { message?: string; code?: number | string };
    };

    if (!resp.ok) {
      const errMessage =
        data.error?.message || `OpenRouter Image HTTP ${resp.status}`;
      if (
        resp.status === 402 ||
        resp.status === 429 ||
        resp.status === 503 ||
        isQuotaOrTransientError(errMessage)
      ) {
        throw new AiModelError(
          `${IMAGE_MODEL_LABELS[modelId]} hiện cần số dư OpenRouter ($1+) hoặc đang tạm bận. Bạn có thể chuyển sang chế độ Tự động hoặc Vẽ SVG AI miễn phí bên dưới.`,
          'QUOTA_OR_UNAVAILABLE',
          true
        );
      }
      throw new AiModelError(errMessage, 'UPSTREAM_ERROR', true);
    }

    const imageUrl = extractOpenRouterImageUrl(data);
    if (!imageUrl) {
      throw new AiModelError(
        `${IMAGE_MODEL_LABELS[modelId]} chưa trả về dữ liệu hình ảnh. Hãy thử lại hoặc đổi model khác.`,
        'QUOTA_OR_UNAVAILABLE',
        true
      );
    }

    return {
      imageUrl,
      modelUsed: IMAGE_MODEL_LABELS[modelId] || modelId,
    };
  } finally {
    clearTimeout(timer);
  }
}

async function callDeepAiImage(prompt: string): Promise<ImageGenerationResult> {
  const deepAiKey = process.env.DEEPAI_API_KEY?.trim();
  if (!deepAiKey || deepAiKey === 'MY_DEEPAI_API_KEY') {
    throw new AiModelError('Chưa cấu hình DEEPAI_API_KEY trên máy chủ.', 'KEY_MISSING', true);
  }

  const formData = new FormData();
  formData.append('text', prompt);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const resp = await fetch('https://api.deepai.org/api/text2img', {
      method: 'POST',
      headers: {
        'api-key': deepAiKey,
      },
      body: formData,
      signal: controller.signal,
    });

    const data = (await resp.json().catch(() => ({}))) as {
      output_url?: string;
      status?: string;
    };

    if (!resp.ok || !data.output_url) {
      const detail = data.status || `DeepAI HTTP ${resp.status}`;
      throw new AiModelError(
        resp.status === 402
          ? 'DeepAI API hiện yêu cầu tài khoản Pro. Bạn có thể chọn chế độ Tự động hoặc Vẽ SVG AI miễn phí bên dưới.'
          : detail,
        'QUOTA_OR_UNAVAILABLE',
        true
      );
    }

    return {
      imageUrl: data.output_url,
      modelUsed: IMAGE_MODEL_LABELS['deepai:text2img'],
    };
  } finally {
    clearTimeout(timer);
  }
}

async function callHfFluxImage(prompt: string): Promise<ImageGenerationResult> {
  const hfToken = getHfToken();
  if (!hfToken) {
    throw new AiModelError('Chưa cấu hình HF_TOKEN trên máy chủ.', 'KEY_MISSING', true);
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const resp = await fetch(
      'https://router.huggingface.co/hf-inference/models/black-forest-labs/FLUX.1-schnell',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${hfToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ inputs: prompt }),
        signal: controller.signal,
      }
    );
    if (!resp.ok) {
      const msg = await resp.text().catch(() => '');
      throw new AiModelError(
        `Hugging Face FLUX HTTP ${resp.status}: ${msg.slice(0, 120)}`,
        'QUOTA_OR_UNAVAILABLE',
        true
      );
    }
    const contentType = resp.headers.get('content-type') || 'image/png';
    const buf = Buffer.from(await resp.arrayBuffer());
    return {
      imageUrl: `data:${contentType.split(';')[0]};base64,${buf.toString('base64')}`,
      modelUsed: IMAGE_MODEL_LABELS['hf:black-forest-labs/FLUX.1-schnell'],
    };
  } finally {
    clearTimeout(timer);
  }
}

async function callPollinationsImageModel(
  rawModelId: string,
  prompt: string
): Promise<ImageGenerationResult> {
  const apiKey = getPollinationsApiKey();
  if (!apiKey) {
    throw new AiModelError(
      'Chưa cấu hình POLLINATIONS_API_KEY trên máy chủ.',
      'KEY_MISSING',
      true
    );
  }

  const encodedPrompt = encodeURIComponent(prompt.slice(0, 1400));
  const url = `https://gen.pollinations.ai/image/${encodedPrompt}?model=${encodeURIComponent(
    rawModelId
  )}&width=1024&height=1024&nologo=true`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45000);
  try {
    const resp = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      signal: controller.signal,
    });

    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      throw new AiModelError(
        `Pollinations Image (${rawModelId}) HTTP ${resp.status}: ${errText.slice(0, 140)}`,
        resp.status === 402 || resp.status === 429 || resp.status === 503
          ? 'QUOTA_OR_UNAVAILABLE'
          : 'UPSTREAM_ERROR',
        true
      );
    }

    const contentType = (resp.headers.get('content-type') || 'image/jpeg')
      .split(';')[0]
      .trim();
    const buf = Buffer.from(await resp.arrayBuffer());
    if (!contentType.startsWith('image/') || buf.byteLength < 1000) {
      throw new AiModelError(
        `Pollinations (${rawModelId}) chưa trả về tệp ảnh hợp lệ.`,
        'UPSTREAM_ERROR',
        true
      );
    }

    const leaf = rawModelId.startsWith('community/')
      ? rawModelId.split('/').slice(-1)[0]
      : rawModelId.includes('/')
        ? rawModelId.split('/').slice(1).join('/')
        : rawModelId;
    return {
      imageUrl: `data:${contentType};base64,${buf.toString('base64')}`,
      modelUsed: `Pollinations · ${leaf}`,
    };
  } finally {
    clearTimeout(timer);
  }
}

async function callXplImageModel(
  rawModelId: string,
  prompt: string,
  attachments: UploadedAttachment[] = []
): Promise<ImageGenerationResult> {
  const apiKey = getXplApiKey();
  if (!apiKey) {
    throw new AiModelError('Chưa cấu hình XPL_API_KEY trên máy chủ.', 'KEY_MISSING', true);
  }

  const isChatImageModel =
    rawModelId.startsWith('gemini-') &&
    (rawModelId.includes('image') || rawModelId.includes('nano-banana'));

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 35000);
  try {
    let resp: Response;
    if (isChatImageModel) {
      const content = buildOpenRouterAttachmentParts(prompt, attachments);
      resp = await fetch('https://api.experientiallabs.ai/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: rawModelId,
          modalities: ['image', 'text'],
          messages: [{ role: 'user', content }],
        }),
        signal: controller.signal,
      });
    } else {
      resp = await fetch('https://api.experientiallabs.ai/v1/images/generations', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: rawModelId,
          prompt,
          size: '1024x1024',
        }),
        signal: controller.signal,
      });
    }

    const data = (await resp.json().catch(() => ({}))) as {
      data?: Array<{ url?: string; b64_json?: string }>;
      error?: { message?: string };
    };

    if (!resp.ok) {
      const rawMsg = data.error?.message || `Experiential Labs HTTP ${resp.status}`;
      if (resp.status === 402 || rawMsg.toLowerCase().includes('verify with a payment')) {
        throw new AiModelError(
          'Tài khoản Experiential Labs cần xác minh thẻ ($1 tạm giữ, không trừ tiền) tại platform.experientiallabs.ai để mở khóa tạo ảnh. Hãy chuyển sang Pollinations hoặc chế độ Tự động bên dưới!',
          'QUOTA_OR_UNAVAILABLE',
          true
        );
      }
      if (
        resp.status === 429 ||
        resp.status === 503 ||
        rawMsg.toLowerCase().includes('purchase')
      ) {
        throw new AiModelError(
          `Model ảnh Experiential Labs (${rawModelId}) hiện chưa mở khóa hoặc chạm giới hạn (${rawMsg}). Hãy chuyển sang Pollinations hoặc chế độ Tự động!`,
          'QUOTA_OR_UNAVAILABLE',
          true
        );
      }
      throw new AiModelError(rawMsg, 'UPSTREAM_ERROR', true);
    }

    let imageUrl: string | null = null;
    if (isChatImageModel) {
      imageUrl = extractOpenRouterImageUrl(data);
    } else {
      const first = data.data?.[0];
      if (first?.url) {
        imageUrl = first.url;
      } else if (first?.b64_json) {
        imageUrl = `data:image/png;base64,${first.b64_json}`;
      }
    }

    if (!imageUrl) {
      throw new AiModelError(
        `Experiential Labs (${rawModelId}) chưa trả về dữ liệu hình ảnh.`,
        'UPSTREAM_ERROR',
        true
      );
    }

    return {
      imageUrl,
      modelUsed: `Experiential Labs · ${rawModelId}`,
    };
  } finally {
    clearTimeout(timer);
  }
}

function b64ImageToDataUrl(b64: string, mimeHint?: string): string {
  const mime =
    mimeHint ||
    (b64.startsWith('/9j/')
      ? 'image/jpeg'
      : b64.startsWith('UklGR')
        ? 'image/webp'
        : 'image/png');
  return `data:${mime};base64,${b64}`;
}

async function callOpenAICompatibleGatewayImage(params: {
  providerName: string;
  envName: string;
  baseUrl: string;
  apiKey: string | null;
  rawModelId: string;
  prompt: string;
  lowBalanceMessage?: string;
}): Promise<ImageGenerationResult> {
  if (!params.apiKey) {
    throw new AiModelError(
      `Chưa cấu hình ${params.envName} trên máy chủ.`,
      'KEY_MISSING',
      true
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45000);
  try {
    const resp = await fetch(`${params.baseUrl}/images/generations`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${params.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: params.rawModelId,
        prompt: params.prompt,
        n: 1,
      }),
      signal: controller.signal,
    });

    const data = (await resp.json().catch(() => ({}))) as {
      message?: string;
      data?: Array<{ url?: string; b64_json?: string; mime_type?: string }>;
      error?: { message?: string; code?: string; data?: { kind?: string } };
    };

    if (!resp.ok) {
      const rawMsg =
        data.error?.message || data.message || `${params.providerName} HTTP ${resp.status}`;
      const lower = rawMsg.toLowerCase();
      if (
        resp.status === 402 ||
        (resp.status === 403 &&
          (lower.includes('fund') || lower.includes('credit') || lower.includes('balance'))) ||
        lower.includes('insufficient') ||
        lower.includes('balance is too low') ||
        lower.includes('run out of funds') ||
        data.error?.data?.kind === 'err_insufficent_credits'
      ) {
        throw new AiModelError(
          params.lowBalanceMessage ||
            `Tài khoản ${params.providerName} (${params.rawModelId}) hiện chưa đủ số dư để tạo ảnh. Hãy chuyển sang AnyModel, Pollinations hoặc chế độ Tự động!`,
          'QUOTA_OR_UNAVAILABLE',
          true
        );
      }
      if (
        resp.status === 404 ||
        resp.status === 429 ||
        resp.status === 502 ||
        resp.status === 503 ||
        isQuotaOrTransientError(rawMsg)
      ) {
        throw new AiModelError(rawMsg, 'QUOTA_OR_UNAVAILABLE', true);
      }
      throw new AiModelError(rawMsg, 'UPSTREAM_ERROR', true);
    }

    const first = data.data?.[0];
    let imageUrl: string | null = null;
    if (first?.url) {
      imageUrl = first.url;
    } else if (first?.b64_json) {
      imageUrl = b64ImageToDataUrl(first.b64_json, first.mime_type);
    }

    if (!imageUrl) {
      throw new AiModelError(
        `${params.providerName} (${params.rawModelId}) chưa trả về dữ liệu hình ảnh.`,
        'UPSTREAM_ERROR',
        true
      );
    }

    return {
      imageUrl,
      modelUsed: `${params.providerName} · ${params.rawModelId}`,
    };
  } finally {
    clearTimeout(timer);
  }
}

async function callAnyModelImageModel(
  rawModelId: string,
  prompt: string
): Promise<ImageGenerationResult> {
  return callOpenAICompatibleGatewayImage({
    providerName: 'AnyModel',
    envName: 'ANYMODEL_API_KEY',
    baseUrl: getAnyModelBaseUrl(),
    apiKey: getAnyModelApiKey(),
    rawModelId,
    prompt,
    lowBalanceMessage: `Tài khoản AnyModel không đủ token cho model ${rawModelId}. Hãy chọn am/flux.2-klein-4b, anymedia/z-image-turbo hoặc Pollinations!`,
  });
}

async function callFreeModelImageModel(
  rawModelId: string,
  prompt: string
): Promise<ImageGenerationResult> {
  return callOpenAICompatibleGatewayImage({
    providerName: 'FreeModel',
    envName: 'FREEMODEL_API_KEY',
    baseUrl: getFreeModelBaseUrl(),
    apiKey: getFreeModelApiKey(),
    rawModelId,
    prompt,
    lowBalanceMessage: `Model ảnh FreeModel (${rawModelId}) cần nạp số dư trên freemodel.in (miễn phí chỉ áp dụng cho 6 model chat). Hãy chuyển sang AnyModel hoặc Pollinations!`,
  });
}

async function callAimlImageModel(
  rawModelId: string,
  prompt: string
): Promise<ImageGenerationResult> {
  return callOpenAICompatibleGatewayImage({
    providerName: 'AIML API',
    envName: 'AIML_API_KEY',
    baseUrl: getAimlBaseUrl(),
    apiKey: getAimlApiKey(),
    rawModelId,
    prompt,
    lowBalanceMessage: `Tài khoản AIML API (${rawModelId}) đã hết số dư (out of funds). Vui lòng nạp thêm tại aimlapi.com/app/billing hoặc chuyển sang AnyModel / Pollinations!`,
  });
}

async function callGroqSvgIllustration(prompt: string): Promise<ImageGenerationResult> {
  const groqKey = getGroqApiKey();
  if (!groqKey) {
    throw new AiModelError('Chưa cấu hình GROQ_API_KEY trên máy chủ.', 'KEY_MISSING', true);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 16000);
  let response: Response;
  let data: {
    choices?: Array<{ message?: { content?: string } }>;
    error?: { message?: string };
  } = {};
  try {
    response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${groqKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'openai/gpt-oss-120b',
        messages: [
          { role: 'system', content: SVG_SYSTEM_INSTRUCTION },
          { role: 'user', content: `Create a rich SVG illustration for: ${prompt}` },
        ],
        temperature: 0.65,
        max_tokens: 4096,
      }),
      signal: controller.signal,
    });

    data = (await response.json().catch(() => ({}))) as typeof data;
  } finally {
    clearTimeout(timer);
  }

  if (!response.ok) {
    const errMsg = data.error?.message || `Groq SVG HTTP ${response.status}`;
    throw new AiModelError(
      errMsg,
      response.status === 429 || response.status === 503 ? 'QUOTA_OR_UNAVAILABLE' : 'UPSTREAM_ERROR',
      true
    );
  }

  const rawText = data.choices?.[0]?.message?.content || '';
  const dataUrl = sanitizeAndEncodeSvg(rawText);
  if (!dataUrl) {
    throw new AiModelError(
      'Model chưa tạo được khung hình SVG hợp lệ. Vui lòng thử mô tả rõ hơn hoặc đổi model.',
      'UPSTREAM_ERROR',
      true
    );
  }

  return {
    imageUrl: dataUrl,
    modelUsed: IMAGE_MODEL_LABELS['groq:openai/gpt-oss-120b-svg'],
  };
}

async function callOpenRouterSvgIllustration(prompt: string): Promise<ImageGenerationResult> {
  const openRouterKey = getOpenRouterApiKey();
  if (!openRouterKey) {
    throw new AiModelError('Chưa cấu hình OPENROUTER_API_KEY trên máy chủ.', 'KEY_MISSING', true);
  }

  const freeSvgModels = ['google/gemma-4-31b-it:free', 'openrouter/free'];
  let lastErr: unknown;

  for (const modelId of freeSvgModels) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 16000);
    try {
      const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${openRouterKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': process.env.APP_URL || 'https://ainawyin.app',
          'X-Title': 'AiNawyin',
        },
        body: JSON.stringify({
          model: modelId,
          messages: [
            { role: 'system', content: SVG_SYSTEM_INSTRUCTION },
            { role: 'user', content: `Create a rich SVG illustration for: ${prompt}` },
          ],
          temperature: 0.65,
          max_tokens: 4096,
        }),
        signal: controller.signal,
      });

      const data = (await response.json().catch(() => ({}))) as {
        model?: string;
        choices?: Array<{ message?: { content?: string | null } }>;
        error?: { message?: string };
      };

      if (!response.ok) {
        lastErr = new Error(data.error?.message || `OpenRouter HTTP ${response.status}`);
        continue;
      }

      const dataUrl = sanitizeAndEncodeSvg(data.choices?.[0]?.message?.content || '');
      if (dataUrl) {
        const short = (data.model || modelId).split('/').pop()?.replace(':free', '') || modelId;
        return {
          imageUrl: dataUrl,
          modelUsed: `OpenRouter · ${short} (SVG AI)`,
        };
      }
    } catch (err) {
      lastErr = err;
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastErr instanceof AiModelError
    ? lastErr
    : new AiModelError(
        'OpenRouter Free hiện đang bận hoặc chưa tạo được hình minh họa. Hãy thử chọn Groq SVG AI hoặc chế độ Tự động.',
        'QUOTA_OR_UNAVAILABLE',
        true
      );
}

async function callGeminiSvgIllustration(
  prompt: string,
  attachments: UploadedAttachment[] = []
): Promise<ImageGenerationResult> {
  const ai = createGeminiClient();
  const userParts: Part[] = [{ text: `Create a rich SVG illustration for: ${prompt}` }];
  for (const att of attachments) {
    const mime = resolveMimeType(att.mimeType, att.originalName);
    if (isTextLikeFile(mime, att.originalName)) {
      userParts.push({
        text: `\n[Reference file: ${att.originalName}]\n${att.buffer.toString('utf8').slice(0, 6000)}`,
      });
    } else if (isGeminiBinarySupported(mime)) {
      userParts.push({
        inlineData: {
          mimeType: mime,
          data: att.buffer.toString('base64'),
        },
      });
    }
  }

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: [{ role: 'user', parts: userParts }],
    config: {
      systemInstruction: SVG_SYSTEM_INSTRUCTION,
    },
  });
  const dataUrl = sanitizeAndEncodeSvg(response.text || '');
  if (!dataUrl) {
    throw new AiModelError('Gemini chưa tạo được hình ảnh SVG hợp lệ.', 'UPSTREAM_ERROR', true);
  }
  return {
    imageUrl: dataUrl,
    modelUsed: IMAGE_MODEL_LABELS['gemini-4-hydrogen-svg'],
  };
}

export async function generateAiImage(
  prompt: string,
  options: { model?: ImageModelId; attachments?: UploadedAttachment[] } = {}
): Promise<ImageGenerationResult> {
  const attachments = options.attachments || [];
  const cleanPrompt = resolveImageGenerationPrompt(
    prompt,
    attachments.map((a) => a.originalName)
  );
  const requestedModel: ImageModelId = options.model || 'auto';

  // Explicit OpenRouter raster image model
  if (
    requestedModel === 'openrouter:google/gemini-3.1-flash-lite-image' ||
    requestedModel === 'openrouter:google/gemini-2.5-flash-image' ||
    requestedModel === 'openrouter:google/gemini-nano-banana-3' ||
    requestedModel === 'openrouter:openai/gpt-5-image'
  ) {
    const modelId = requestedModel.replace('openrouter:', '') as
      | 'google/gemini-3.1-flash-lite-image'
      | 'google/gemini-2.5-flash-image'
      | 'google/gemini-nano-banana-3'
      | 'openai/gpt-5-image';
    return await callOpenRouterImageModel(modelId, cleanPrompt, attachments);
  }

  // Enrich prompt with attached text/media context for text-to-image / SVG providers
  const getEnrichedPrompt = () => resolveVisualPromptFromAttachments(cleanPrompt, attachments);

  if (requestedModel.startsWith('pollinations:')) {
    const rawId = requestedModel.replace('pollinations:', '');
    return await callPollinationsImageModel(rawId, await getEnrichedPrompt());
  }

  if (requestedModel.startsWith('anymodel:')) {
    const rawId = requestedModel.replace('anymodel:', '');
    const enriched = await getEnrichedPrompt();
    const backups = [
      rawId,
      ...['am/flux.2-klein-4b', 'anymedia/z-image-turbo'].filter((m) => m !== rawId),
    ];
    let lastErr: unknown;
    for (let i = 0; i < backups.length; i++) {
      const candidate = backups[i];
      try {
        const res = await callAnyModelImageModel(candidate, enriched);
        return {
          ...res,
          switchedNotice:
            i > 0
              ? `AnyModel · ${rawId} đang bận — đã tự động chuyển sang ${res.modelUsed}.`
              : undefined,
        };
      } catch (err) {
        lastErr = err;
        if (!(err instanceof AiModelError && err.code === 'QUOTA_OR_UNAVAILABLE')) {
          throw err;
        }
      }
    }
    throw lastErr instanceof AiModelError
      ? lastErr
      : new AiModelError(
          'Model ảnh AnyModel hiện đang bận hoặc hết số dư.',
          'QUOTA_OR_UNAVAILABLE',
          true
        );
  }

  if (requestedModel.startsWith('freemodel:')) {
    const rawId = requestedModel.replace('freemodel:', '');
    return await callFreeModelImageModel(rawId, await getEnrichedPrompt());
  }

  if (requestedModel.startsWith('aiml:')) {
    const rawId = requestedModel.replace('aiml:', '');
    return await callAimlImageModel(rawId, await getEnrichedPrompt());
  }

  if (requestedModel.startsWith('xpl:')) {
    const rawId = requestedModel.replace('xpl:', '');
    const enriched = await getEnrichedPrompt();
    return await callXplImageModel(rawId, enriched, attachments);
  }

  if (requestedModel === 'hf:black-forest-labs/FLUX.1-schnell') {
    return await callHfFluxImage(await getEnrichedPrompt());
  }

  if (requestedModel === 'deepai:text2img') {
    return await callDeepAiImage(await getEnrichedPrompt());
  }

  if (requestedModel === 'groq:openai/gpt-oss-120b-svg') {
    return await callGroqSvgIllustration(await getEnrichedPrompt());
  }

  if (requestedModel === 'openrouter:free-svg') {
    return await callOpenRouterSvgIllustration(await getEnrichedPrompt());
  }

  // Auto mode: Pollinations (live raster) -> AnyModel -> HuggingFace FLUX -> OpenRouter Image -> FreeModel -> Experiential Labs -> DeepAI -> AIML -> Free Chat AI SVG
  const fallbackReasons: string[] = [];
  const enrichedPrompt = await getEnrichedPrompt();

  if (getPollinationsApiKey()) {
    for (const pollImg of ['black-forest-labs/flux.1-schnell', 'microsoft/mai-image-2.7-flash']) {
      try {
        return await callPollinationsImageModel(pollImg, enrichedPrompt);
      } catch {
        // try next Pollinations image model
      }
    }
    fallbackReasons.push('Pollinations Image tạm bận');
  }

  if (getAnyModelApiKey()) {
    for (const amImg of ['am/flux.2-klein-4b', 'anymedia/z-image-turbo']) {
      try {
        return await callAnyModelImageModel(amImg, enrichedPrompt);
      } catch {
        // try next AnyModel image model
      }
    }
    fallbackReasons.push('AnyModel Image tạm bận');
  }

  if (getHfToken()) {
    try {
      return await callHfFluxImage(enrichedPrompt);
    } catch {
      fallbackReasons.push('Hugging Face FLUX tạm bận');
    }
  }

  if (getOpenRouterApiKey()) {
    try {
      return await callOpenRouterImageModel(
        'google/gemini-3.1-flash-lite-image',
        cleanPrompt,
        attachments
      );
    } catch (err) {
      if (!(err instanceof AiModelError && err.code === 'KEY_MISSING')) {
        fallbackReasons.push('OpenRouter Image cần số dư trả phí');
      }
    }
  }

  if (getFreeModelApiKey()) {
    try {
      return await callFreeModelImageModel('sunburst-2.5', enrichedPrompt);
    } catch {
      fallbackReasons.push('FreeModel Image cần nạp số dư');
    }
  }

  if (getXplApiKey()) {
    try {
      return await callXplImageModel('grok-imagine-image', enrichedPrompt, attachments);
    } catch {
      fallbackReasons.push('Experiential Labs cần xác minh thẻ');
    }
  }

  if (process.env.DEEPAI_API_KEY?.trim() && process.env.DEEPAI_API_KEY !== 'MY_DEEPAI_API_KEY') {
    try {
      return await callDeepAiImage(enrichedPrompt);
    } catch {
      fallbackReasons.push('DeepAI yêu cầu gói Pro');
    }
  }

  if (getAimlApiKey()) {
    try {
      return await callAimlImageModel('flux/schnell', enrichedPrompt);
    } catch {
      fallbackReasons.push('AIML API hết số dư');
    }
  }

  const noticePrefix =
    fallbackReasons.length > 0
      ? `${Array.from(new Set(fallbackReasons)).join(' & ')} — đã tự động chuyển sang model chat miễn phí để vẽ ảnh SVG AI.`
      : undefined;

  if (getGroqApiKey()) {
    try {
      const res = await callGroqSvgIllustration(enrichedPrompt);
      return {
        ...res,
        switchedNotice: noticePrefix,
      };
    } catch {
      // fall through
    }
  }

  if (getOpenRouterApiKey()) {
    try {
      const res = await callOpenRouterSvgIllustration(enrichedPrompt);
      return {
        ...res,
        switchedNotice: noticePrefix,
      };
    } catch {
      // fall through
    }
  }

  if (getGeminiApiKey()) {
    try {
      const res = await callGeminiSvgIllustration(cleanPrompt, attachments);
      return {
        ...res,
        switchedNotice: noticePrefix,
      };
    } catch {
      // fall through
    }
  }

  throw new AiModelError(
    'Các API tạo ảnh hiện đang bận hoặc yêu cầu hạn mức trả phí. Vui lòng thử lại sau ít phút (lượt tạo ảnh của bạn chưa bị trừ).',
    'QUOTA_OR_UNAVAILABLE',
    true
  );
}

export function getChatAndImageApiDiagnostics() {
  const hasGemini = Boolean(getGeminiApiKey());
  const hasGroq = Boolean(getGroqApiKey());
  const hasOpenRouter = Boolean(getOpenRouterApiKey());
  const hasPollinations = Boolean(getPollinationsApiKey());
  const hasAnyModel = Boolean(getAnyModelApiKey());
  const hasFreeModel = Boolean(getFreeModelApiKey());
  const hasBansos = Boolean(getBansosApiKey());
  const hasNumes = Boolean(getNumesApiKey());
  const hasLlmFlux = Boolean(getLlmFluxApiKey());
  const hasXpl = Boolean(getXplApiKey());
  const hasAiml = Boolean(getAimlApiKey());
  const hasDeepAi = Boolean(
    process.env.DEEPAI_API_KEY?.trim() && process.env.DEEPAI_API_KEY !== 'MY_DEEPAI_API_KEY'
  );
  const hasHf = Boolean(getHfToken());

  return {
    hasGemini,
    hasGroq,
    hasOpenRouter,
    hasPollinations,
    hasAnyModel,
    hasFreeModel,
    hasBansos,
    hasNumes,
    hasLlmFlux,
    hasXpl,
    hasAiml,
    hasDeepAi,
    hasHf,
  };
}
