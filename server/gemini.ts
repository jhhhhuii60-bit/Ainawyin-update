import { GoogleGenAI, type Part } from '@google/genai';
import { isTextLikeFile } from '../src/shared/logic.ts';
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

function createGeminiClient(): GoogleGenAI {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new AiModelError(
      'Chưa cấu hình GEMINI_API_KEY trên máy chủ.',
      'KEY_MISSING',
      Boolean(getGroqApiKey() || getOpenRouterApiKey())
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

  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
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
  });

  const data = (await response.json().catch(() => ({}))) as {
    choices?: Array<{ message?: { content?: string } }>;
    error?: { message?: string; code?: string };
  };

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

  const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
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
  });

  const data = (await response.json().catch(() => ({}))) as {
    model?: string;
    choices?: Array<{ message?: { content?: string | null } }>;
    error?: { message?: string; code?: number | string };
  };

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
          'Các model OpenRouter hiện đang chạm giới hạn hoặc bận. Bạn có thể chuyển sang Groq hoặc chế độ Tự động.',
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
            'Các model Groq hiện đang chạm giới hạn hoặc quá tải. Bạn có thể chuyển sang OpenRouter hoặc Gemini bên dưới.',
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
          `Model ${MODEL_LABELS[requestedModel]} đã hết hạn mức miễn phí hoặc đang quá tải. Hãy bấm nút chuyển sang Groq / OpenRouter hoặc chọn chế độ Tự động bên dưới!`,
          'QUOTA_OR_UNAVAILABLE',
          true
        );
      }
      throw err instanceof Error ? err : new Error('GEMINI_ERROR');
    }
  }

  // 4. 'auto' mode: Gemini -> Groq (when compatible with attachments) -> OpenRouter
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

  // Check if attachments contain non-image binary files (video/PDF) that Groq cannot read natively
  const hasBinaryForOpenRouter = attachments.some((att) => {
    const mime = resolveMimeType(att.mimeType, att.originalName);
    return !mime.startsWith('image/') && !isTextLikeFile(mime, att.originalName);
  });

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
          switchedNotice: `${fallbackReason} — hệ thống đã tự động chuyển sang ${label}.`,
        };
      } catch (err) {
        if (err instanceof AiModelError && err.code === 'UNSUPPORTED_ATTACHMENT') {
          break;
        }
        if (!isQuotaOrTransientError(err)) {
          throw err;
        }
        fallbackReason = 'Gemini và Groq hiện đang quá tải hoặc hết hạn mức miễn phí';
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
          switchedNotice: `${fallbackReason} — hệ thống đã tự động chuyển sang ${label}.`,
        };
      } catch (err) {
        if (!isQuotaOrTransientError(err)) {
          throw err;
        }
      }
    }
  }

  throw new AiModelError(
    'Tất cả model miễn phí (Gemini, Groq & OpenRouter) hiện đang hết hạn mức hoặc tạm bận. Vui lòng thử lại sau ít phút (lượt dùng của bạn chưa bị trừ).',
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

async function callOpenRouterImageModel(
  modelId:
    | 'google/gemini-3.1-flash-lite-image'
    | 'google/gemini-2.5-flash-image'
    | 'google/gemini-nano-banana-3'
    | 'openai/gpt-5-image',
  prompt: string
): Promise<ImageGenerationResult> {
  const openRouterKey = getOpenRouterApiKey();
  if (!openRouterKey) {
    throw new AiModelError(
      'Chưa cấu hình OPENROUTER_API_KEY trên máy chủ.',
      'KEY_MISSING',
      true
    );
  }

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
        messages: [{ role: 'user', content: prompt }],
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

async function callGroqSvgIllustration(prompt: string): Promise<ImageGenerationResult> {
  const groqKey = getGroqApiKey();
  if (!groqKey) {
    throw new AiModelError('Chưa cấu hình GROQ_API_KEY trên máy chủ.', 'KEY_MISSING', true);
  }

  const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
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
  });

  const data = (await response.json().catch(() => ({}))) as {
    choices?: Array<{ message?: { content?: string } }>;
    error?: { message?: string };
  };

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

async function callGeminiSvgIllustration(prompt: string): Promise<ImageGenerationResult> {
  const ai = createGeminiClient();
  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Create a rich SVG illustration for: ${prompt}`,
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
  options: { model?: ImageModelId } = {}
): Promise<ImageGenerationResult> {
  const cleanPrompt = prompt.trim();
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
    return await callOpenRouterImageModel(modelId, cleanPrompt);
  }

  // Explicit DeepAI
  if (requestedModel === 'deepai:text2img') {
    return await callDeepAiImage(cleanPrompt);
  }

  // Explicit Groq SVG AI
  if (requestedModel === 'groq:openai/gpt-oss-120b-svg') {
    return await callGroqSvgIllustration(cleanPrompt);
  }

  // Explicit OpenRouter Free SVG AI
  if (requestedModel === 'openrouter:free-svg') {
    return await callOpenRouterSvgIllustration(cleanPrompt);
  }

  // Auto mode: Try OpenRouter Image models -> DeepAI -> Free Chat AI SVG (Groq / OpenRouter / Gemini)
  const fallbackReasons: string[] = [];

  if (getOpenRouterApiKey()) {
    const orImageModels: Array<
      'google/gemini-3.1-flash-lite-image' | 'google/gemini-2.5-flash-image'
    > = ['google/gemini-3.1-flash-lite-image', 'google/gemini-2.5-flash-image'];
    for (const modelId of orImageModels) {
      try {
        return await callOpenRouterImageModel(modelId, cleanPrompt);
      } catch (err) {
        if (err instanceof AiModelError && err.code === 'KEY_MISSING') break;
        fallbackReasons.push('OpenRouter Image cần số dư trả phí');
        break; // 402 openrouter_credits applies account-wide for paid image output
      }
    }
  }

  if (process.env.DEEPAI_API_KEY?.trim() && process.env.DEEPAI_API_KEY !== 'MY_DEEPAI_API_KEY') {
    try {
      return await callDeepAiImage(cleanPrompt);
    } catch {
      fallbackReasons.push('DeepAI yêu cầu gói Pro');
    }
  }

  const noticePrefix =
    fallbackReasons.length > 0
      ? `${Array.from(new Set(fallbackReasons)).join(' & ')} — đã tự động chuyển sang model chat miễn phí để vẽ ảnh SVG AI.`
      : undefined;

  if (getGroqApiKey()) {
    try {
      const res = await callGroqSvgIllustration(cleanPrompt);
      return {
        ...res,
        switchedNotice: noticePrefix,
      };
    } catch {
      // fall through to OpenRouter / Gemini
    }
  }

  if (getOpenRouterApiKey()) {
    try {
      const res = await callOpenRouterSvgIllustration(cleanPrompt);
      return {
        ...res,
        switchedNotice: noticePrefix,
      };
    } catch {
      // fall through to Gemini
    }
  }

  if (getGeminiApiKey()) {
    try {
      const res = await callGeminiSvgIllustration(cleanPrompt);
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
