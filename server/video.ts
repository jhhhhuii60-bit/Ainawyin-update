import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import {
  VIDEO_ASPECT_RATIOS,
  VIDEO_FIXED_DURATION_SECONDS,
  VIDEO_FIXED_RESOLUTION,
  getTodayDateKey,
  normalizeVideoAspectRatio,
} from '../src/shared/logic.ts';
import { ANYMODEL_VIDEO_SPECS } from '../src/shared/extraProvidersCatalog.ts';
import type {
  GeneratedVideoItem,
  VideoAspectRatio,
  VideoModelId,
} from '../src/shared/types.ts';
import {
  UPLOADS_DIR,
  getDb,
  getUserVideoQuota,
  incrementUserVideoQuota,
  recordActivityLog,
  saveDb,
  type StoredUser,
} from './store.ts';

// Per-user concurrency lock to prevent multi-tab / simultaneous quota bypass
const activeUserLocks = new Set<string>();

export class VideoGenerationError extends Error {
  status: number;
  constructor(message: string, status = 503) {
    super(message);
    this.name = 'VideoGenerationError';
    this.status = status;
  }
}

function getHfToken(): string | null {
  const val = process.env.HF_TOKEN?.trim() || process.env.HUGGINGFACE_API_KEY?.trim();
  if (!val || val.startsWith('MY_')) return null;
  return val;
}

function getLtxApiKey(): string | null {
  const val = process.env.LTX_API_KEY?.trim() || process.env.VIDEO_API_KEY?.trim();
  if (!val || val.startsWith('MY_')) return null;
  return val;
}

function getGeminiApiKey(): string | null {
  const val = process.env.GEMINI_API_KEY?.trim();
  if (!val || val === 'MY_GEMINI_API_KEY') return null;
  return val;
}

function getXplApiKey(): string | null {
  const val = process.env.XPL_API_KEY?.trim();
  if (!val || val.startsWith('MY_')) return null;
  return val;
}

function getAnyModelApiKey(): string | null {
  const val = process.env.ANYMODEL_API_KEY?.trim();
  if (!val || val.startsWith('MY_')) return null;
  return val;
}

function getAnyModelBaseUrl(): string {
  const raw = process.env.ANYMODEL_BASE_URL?.trim() || 'https://anymodel.org/v1';
  return raw.replace(/\/+$/, '');
}

function getAimlApiKey(): string | null {
  const val = process.env.AIML_API_KEY?.trim();
  if (!val || val.startsWith('MY_')) return null;
  return val;
}

function getAimlBaseUrl(): string {
  const raw = process.env.AIML_BASE_URL?.trim() || 'https://api.aimlapi.com/v1';
  return raw.replace(/\/+$/, '');
}

function saveVideoBufferToUploads(buffer: Buffer, ext = '.mp4'): string {
  getDb(); // ensures UPLOADS_DIR exists
  const filename = `video-${Date.now()}-${crypto.randomBytes(5).toString('hex')}${ext}`;
  const outPath = path.join(UPLOADS_DIR, filename);
  fs.writeFileSync(outPath, buffer);
  return `/uploads/${filename}`;
}

async function callHuggingFaceVideo(params: {
  hfModel: string;
  prompt: string;
  aspectRatio: VideoAspectRatio;
  referenceImage?: { buffer: Buffer; mimeType: string };
}): Promise<{ videoUrl: string; modelUsed: string }> {
  const hfToken = getHfToken();
  if (!hfToken) {
    throw new VideoGenerationError(
      'Chưa cấu hình HF_TOKEN trên máy chủ cho Hugging Face Video Inference.',
      503
    );
  }

  const ratioSpec =
    VIDEO_ASPECT_RATIOS.find((r) => r.value === params.aspectRatio) || VIDEO_ASPECT_RATIOS[0];

  const payload: Record<string, unknown> = {
    inputs: params.prompt,
    parameters: {
      num_frames: 49,
      fps: 10,
      width: ratioSpec.dimensions480p.width,
      height: ratioSpec.dimensions480p.height,
    },
  };

  if (params.referenceImage && params.hfModel.includes('TI2V')) {
    payload.image = params.referenceImage.buffer.toString('base64');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 90000);
  try {
    const resp = await fetch(`https://router.huggingface.co/hf-inference/models/${params.hfModel}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${hfToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      throw new VideoGenerationError(
        `Hugging Face (${params.hfModel}) trả về HTTP ${resp.status}${errText ? `: ${errText.slice(0, 140)}` : ''}`,
        resp.status === 401 || resp.status === 403 ? 401 : 503
      );
    }

    const contentType = resp.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const json = (await resp.json().catch(() => ({}))) as { error?: string; video_url?: string };
      if (json.video_url) {
        return { videoUrl: json.video_url, modelUsed: `Hugging Face · ${params.hfModel}` };
      }
      throw new VideoGenerationError(
        json.error || `Hugging Face (${params.hfModel}) không trả về tệp video.`,
        503
      );
    }

    const buf = Buffer.from(await resp.arrayBuffer());
    if (buf.byteLength < 1000) {
      throw new VideoGenerationError(
        `Dữ liệu video trả về từ Hugging Face (${params.hfModel}) không hợp lệ.`,
        502
      );
    }

    const localUrl = saveVideoBufferToUploads(buf, '.mp4');
    return {
      videoUrl: localUrl,
      modelUsed: `Hugging Face · ${params.hfModel}`,
    };
  } finally {
    clearTimeout(timer);
  }
}

async function callLtxV2Video(params: {
  prompt: string;
  aspectRatio: VideoAspectRatio;
  referenceImage?: { buffer: Buffer; mimeType: string };
  onProgress: (p: number) => void;
}): Promise<{ videoUrl: string; modelUsed: string }> {
  const apiKey = getLtxApiKey();
  if (!apiKey) {
    throw new VideoGenerationError(
      'Chưa cấu hình LTX_API_KEY / VIDEO_API_KEY trên máy chủ.',
      503
    );
  }

  const ratioSpec =
    VIDEO_ASPECT_RATIOS.find((r) => r.value === params.aspectRatio) || VIDEO_ASPECT_RATIOS[0];
  const resolutionStr = `${ratioSpec.dimensions480p.width}x${ratioSpec.dimensions480p.height}`;

  const endpoint = params.referenceImage
    ? 'https://api.ltx.io/v2/image-to-video'
    : 'https://api.ltx.io/v2/text-to-video';

  const body: Record<string, unknown> = {
    prompt: params.prompt,
    model: 'ltx-2-3-fast',
    duration: VIDEO_FIXED_DURATION_SECONDS,
    resolution: resolutionStr,
  };
  if (params.referenceImage) {
    body.image_uri = `data:${params.referenceImage.mimeType};base64,${params.referenceImage.buffer.toString('base64')}`;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  let createResp: Response;
  try {
    createResp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }

  if (!createResp.ok) {
    const data = (await createResp.json().catch(() => ({}))) as {
      error?: { message?: string };
      message?: string;
    };
    const msg = data.error?.message || data.message || `LTX API HTTP ${createResp.status}`;
    throw new VideoGenerationError(
      `Lightricks LTX API từ chối xác thực hoặc tạm bận (${msg}).`,
      createResp.status === 401 ? 401 : 503
    );
  }

  const ct = createResp.headers.get('content-type') || '';
  if (ct.includes('video/')) {
    const buf = Buffer.from(await createResp.arrayBuffer());
    return {
      videoUrl: saveVideoBufferToUploads(buf, '.mp4'),
      modelUsed: 'Lightricks · LTX-2.3 Fast',
    };
  }

  const jobJson = (await createResp.json().catch(() => ({}))) as {
    id?: string;
    status?: string;
    result?: { video_url?: string };
  };

  if (jobJson.result?.video_url) {
    return {
      videoUrl: jobJson.result.video_url,
      modelUsed: 'Lightricks · LTX-2.3 Fast',
    };
  }

  if (!jobJson.id) {
    throw new VideoGenerationError('LTX API không trả về mã tác vụ video.', 502);
  }

  // Poll up to ~90s
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 3000));
    params.onProgress(Math.min(90, 20 + i * 2));
    const pollResp = await fetch(`${endpoint}/${encodeURIComponent(jobJson.id)}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!pollResp.ok) continue;
    const pollCt = pollResp.headers.get('content-type') || '';
    if (pollCt.includes('video/')) {
      const buf = Buffer.from(await pollResp.arrayBuffer());
      return {
        videoUrl: saveVideoBufferToUploads(buf, '.mp4'),
        modelUsed: 'Lightricks · LTX-2.3 Fast',
      };
    }
    const statusData = (await pollResp.json().catch(() => ({}))) as {
      status?: string;
      result?: { video_url?: string };
      error?: { message?: string };
    };
    if (statusData.status === 'completed' && statusData.result?.video_url) {
      return {
        videoUrl: statusData.result.video_url,
        modelUsed: 'Lightricks · LTX-2.3 Fast',
      };
    }
    if (statusData.status === 'failed') {
      throw new VideoGenerationError(
        statusData.error?.message || 'Tác vụ tạo video LTX thất bại.',
        502
      );
    }
  }

  throw new VideoGenerationError('Quá thời gian chờ xử lý từ LTX Video API.', 504);
}

async function callGeminiVeoVideo(params: {
  prompt: string;
  aspectRatio: VideoAspectRatio;
  referenceImage?: { buffer: Buffer; mimeType: string };
  onProgress: (p: number) => void;
}): Promise<{ videoUrl: string; modelUsed: string }> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new VideoGenerationError('Chưa cấu hình GEMINI_API_KEY cho Gemini Veo.', 503);
  }
  const ai = new GoogleGenAI({ apiKey });
  const reqConfig: Record<string, unknown> = {
    prompt: params.prompt,
    config: {
      aspectRatio: params.aspectRatio === '1:1' ? '16:9' : params.aspectRatio,
      durationSeconds: VIDEO_FIXED_DURATION_SECONDS,
      resolution: VIDEO_FIXED_RESOLUTION,
    },
  };
  if (params.referenceImage) {
    reqConfig.image = {
      imageBytes: params.referenceImage.buffer.toString('base64'),
      mimeType: params.referenceImage.mimeType,
    };
  }

  let operation = await ai.models.generateVideos({
    model: 'veo-2.0-generate-001',
    ...reqConfig,
  });

  for (let i = 0; i < 30; i++) {
    if (operation?.done) break;
    await new Promise((r) => setTimeout(r, 3000));
    params.onProgress(Math.min(90, 25 + i * 2));
    operation = await ai.operations.getVideosOperation({ operation });
  }

  const generatedVideo = operation?.response?.generatedVideos?.[0]?.video;
  const videoUri = generatedVideo?.uri;
  if (!videoUri) {
    throw new VideoGenerationError('Gemini Veo không trả về video hợp lệ.', 502);
  }

  const dlResp = await fetch(`${videoUri}&key=${encodeURIComponent(apiKey)}`);
  if (!dlResp.ok) {
    throw new VideoGenerationError(`Không tải được video từ Gemini (${dlResp.status}).`, 502);
  }
  const buf = Buffer.from(await dlResp.arrayBuffer());
  return {
    videoUrl: saveVideoBufferToUploads(buf, '.mp4'),
    modelUsed: 'Gemini · Veo Video',
  };
}

async function callXplVideo(params: {
  xplModel: string;
  prompt: string;
  aspectRatio: VideoAspectRatio;
  onProgress: (p: number) => void;
}): Promise<{ videoUrl: string; modelUsed: string }> {
  const apiKey = getXplApiKey();
  if (!apiKey) {
    throw new VideoGenerationError('Chưa cấu hình XPL_API_KEY cho Experiential Labs.', 503);
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  let resp: Response;
  try {
    resp = await fetch('https://api.experientiallabs.ai/v1/videos', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: params.xplModel,
        prompt: params.prompt,
        duration: VIDEO_FIXED_DURATION_SECONDS,
        aspect_ratio: params.aspectRatio,
      }),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }

  if (!resp.ok) {
    const errJson = (await resp.json().catch(() => ({}))) as {
      error?: { message?: string; type?: string };
      message?: string;
    };
    const rawMsg =
      errJson.error?.message || errJson.message || `Experiential Labs HTTP ${resp.status}`;
    if (resp.status === 402 || rawMsg.toLowerCase().includes('verify with a payment')) {
      throw new VideoGenerationError(
        'Tài khoản Experiential Labs cần xác minh thẻ ($1 tạm giữ, không trừ tiền) tại platform.experientiallabs.ai để tạo video.',
        402
      );
    }
    if (resp.status === 429 || rawMsg.toLowerCase().includes('purchase')) {
      throw new VideoGenerationError(
        `Model ${params.xplModel} trên Experiential Labs hiện yêu cầu mở khóa hoặc đã chạm giới hạn (${rawMsg}).`,
        429
      );
    }
    throw new VideoGenerationError(
      `Experiential Labs (${params.xplModel}) trả về HTTP ${resp.status}: ${rawMsg.slice(0, 140)}`,
      502
    );
  }

  const ct = resp.headers.get('content-type') || '';
  if (ct.includes('video/')) {
    const buf = Buffer.from(await resp.arrayBuffer());
    return {
      videoUrl: saveVideoBufferToUploads(buf, '.mp4'),
      modelUsed: `Experiential Labs · ${params.xplModel}`,
    };
  }

  const data = (await resp.json().catch(() => ({}))) as {
    id?: string;
    status?: string;
    url?: string;
    video_url?: string;
    data?: Array<{ url?: string; b64_json?: string }>;
  };

  const directUrl = data.video_url || data.url || data.data?.[0]?.url;
  if (directUrl) {
    return {
      videoUrl: directUrl,
      modelUsed: `Experiential Labs · ${params.xplModel}`,
    };
  }
  if (data.data?.[0]?.b64_json) {
    const buf = Buffer.from(data.data[0].b64_json, 'base64');
    return {
      videoUrl: saveVideoBufferToUploads(buf, '.mp4'),
      modelUsed: `Experiential Labs · ${params.xplModel}`,
    };
  }

  if (data.id) {
    for (let i = 0; i < 30; i++) {
      await new Promise((r) => setTimeout(r, 3000));
      params.onProgress(Math.min(90, 20 + i * 2));
      const pollResp = await fetch(
        `https://api.experientiallabs.ai/v1/videos/${encodeURIComponent(data.id)}`,
        { headers: { Authorization: `Bearer ${apiKey}` } }
      );
      if (!pollResp.ok) continue;
      const pollCt = pollResp.headers.get('content-type') || '';
      if (pollCt.includes('video/')) {
        const buf = Buffer.from(await pollResp.arrayBuffer());
        return {
          videoUrl: saveVideoBufferToUploads(buf, '.mp4'),
          modelUsed: `Experiential Labs · ${params.xplModel}`,
        };
      }
      const pollJson = (await pollResp.json().catch(() => ({}))) as {
        status?: string;
        url?: string;
        video_url?: string;
        error?: { message?: string };
      };
      const readyUrl = pollJson.video_url || pollJson.url;
      if ((pollJson.status === 'completed' || readyUrl) && readyUrl) {
        return {
          videoUrl: readyUrl,
          modelUsed: `Experiential Labs · ${params.xplModel}`,
        };
      }
      if (pollJson.status === 'failed') {
        throw new VideoGenerationError(
          pollJson.error?.message || `Experiential Labs (${params.xplModel}) tạo video thất bại.`,
          502
        );
      }
    }
  }

  throw new VideoGenerationError(
    `Experiential Labs (${params.xplModel}) không trả về tệp video hợp lệ.`,
    502
  );
}

async function callAnyModelVideo(params: {
  rawModelId: string;
  prompt: string;
  aspectRatio: VideoAspectRatio;
  referenceImage?: { buffer: Buffer; mimeType: string };
  onProgress: (p: number) => void;
}): Promise<{ videoUrl: string; modelUsed: string }> {
  const apiKey = getAnyModelApiKey();
  if (!apiKey) {
    throw new VideoGenerationError(
      'Chưa cấu hình ANYMODEL_API_KEY trên máy chủ.',
      503
    );
  }

  const baseUrl = getAnyModelBaseUrl();
  const spec = ANYMODEL_VIDEO_SPECS.find((s) => s.rawId === params.rawModelId);
  const body: Record<string, unknown> = {
    model: params.rawModelId,
    prompt: params.prompt.slice(0, 1950),
    duration: spec?.fixedDuration ?? VIDEO_FIXED_DURATION_SECONDS,
    aspect_ratio: params.aspectRatio,
  };
  if (spec?.preferredResolution) {
    body.resolution = spec.preferredResolution;
  }
  if (params.referenceImage && spec?.supportsReferenceImage) {
    body.image = {
      url: `data:${params.referenceImage.mimeType};base64,${params.referenceImage.buffer.toString('base64')}`,
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 35000);
  let createResp: Response;
  try {
    createResp = await fetch(`${baseUrl}/videos/generations`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': crypto.randomUUID(),
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }

  const connectionId = createResp.headers.get('x-9router-connection-id');
  const createData = (await createResp.json().catch(() => ({}))) as {
    request_id?: string;
    id?: string;
    url?: string;
    video_url?: string;
    video?: { url?: string };
    error?: { message?: string; code?: string };
    message?: string;
  };

  if (!createResp.ok) {
    const msg =
      createData.error?.message ||
      createData.message ||
      `AnyModel Video HTTP ${createResp.status}`;
    if (createResp.status === 402 || msg.toLowerCase().includes('not enough')) {
      throw new VideoGenerationError(
        `AnyModel (${params.rawModelId}) vượt quá số dư token hiện có (${msg}). Hãy chọn xai/grok-imagine-video (5s · 480p) hoặc Hugging Face!`,
        402
      );
    }
    throw new VideoGenerationError(`AnyModel Video (${params.rawModelId}): ${msg}`, 503);
  }

  const directUrl = createData.video?.url || createData.video_url || createData.url;
  if (directUrl) {
    return {
      videoUrl: directUrl,
      modelUsed: `AnyModel · ${params.rawModelId}`,
    };
  }

  const requestId = createData.request_id || createData.id;
  if (!requestId) {
    throw new VideoGenerationError(
      `AnyModel (${params.rawModelId}) không trả về mã tác vụ video.`,
      502
    );
  }

  const pollHeaders: Record<string, string> = {
    Authorization: `Bearer ${apiKey}`,
  };
  if (connectionId) {
    pollHeaders['x-9router-connection-id'] = connectionId;
  }

  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 4000));
    params.onProgress(Math.min(92, 20 + i * 2));

    const pollResp = await fetch(`${baseUrl}/videos/${encodeURIComponent(requestId)}`, {
      headers: pollHeaders,
    });
    if (!pollResp.ok) continue;

    const pollJson = (await pollResp.json().catch(() => ({}))) as {
      status?: string;
      state?: string;
      url?: string;
      video_url?: string;
      video?: { url?: string };
      output?: { url?: string };
      error?: { message?: string } | string;
    };

    const st = String(pollJson.status || pollJson.state || '').toLowerCase();
    const readyExternalUrl =
      pollJson.video?.url || pollJson.video_url || pollJson.output?.url || pollJson.url;

    if (st === 'failed' || st === 'error' || st === 'cancelled' || st === 'canceled') {
      const errMsg =
        typeof pollJson.error === 'string'
          ? pollJson.error
          : pollJson.error?.message || 'tạo video thất bại';
      throw new VideoGenerationError(`AnyModel (${params.rawModelId}): ${errMsg}`, 502);
    }

    if (
      st === 'completed' ||
      st === 'succeeded' ||
      st === 'done' ||
      st === 'ready' ||
      Boolean(readyExternalUrl)
    ) {
      // Download through AnyModel gateway so browser playback never fails on provider cookies
      try {
        const contentResp = await fetch(
          `${baseUrl}/videos/${encodeURIComponent(requestId)}/content`,
          { headers: pollHeaders }
        );
        if (contentResp.ok) {
          const ct = contentResp.headers.get('content-type') || '';
          if (ct.includes('video/') || ct.includes('application/octet-stream')) {
            const buf = Buffer.from(await contentResp.arrayBuffer());
            if (buf.byteLength > 1000) {
              return {
                videoUrl: saveVideoBufferToUploads(buf, '.mp4'),
                modelUsed: `AnyModel · ${params.rawModelId}`,
              };
            }
          }
        }
      } catch {
        // Fallback to direct URL if returned
      }
      if (readyExternalUrl) {
        return {
          videoUrl: readyExternalUrl,
          modelUsed: `AnyModel · ${params.rawModelId}`,
        };
      }
    }
  }

  throw new VideoGenerationError(
    `AnyModel (${params.rawModelId}) xử lý quá thời gian chờ.`,
    504
  );
}

async function callAimlVideo(params: {
  rawModelId: string;
  prompt: string;
  aspectRatio: VideoAspectRatio;
  referenceImage?: { buffer: Buffer; mimeType: string };
  onProgress: (p: number) => void;
}): Promise<{ videoUrl: string; modelUsed: string }> {
  const apiKey = getAimlApiKey();
  if (!apiKey) {
    throw new VideoGenerationError('Chưa cấu hình AIML_API_KEY trên máy chủ.', 503);
  }

  const baseRoot = getAimlBaseUrl().replace(/\/v1$/, '');
  const body: Record<string, unknown> = {
    model: params.rawModelId,
    prompt: params.prompt.slice(0, 1950),
    duration: VIDEO_FIXED_DURATION_SECONDS,
    aspect_ratio: params.aspectRatio,
  };
  if (params.referenceImage) {
    body.image_url = `data:${params.referenceImage.mimeType};base64,${params.referenceImage.buffer.toString('base64')}`;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 35000);
  let createResp: Response;
  try {
    createResp = await fetch(`${baseRoot}/v2/video/generations`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }

  const createData = (await createResp.json().catch(() => ({}))) as {
    id?: string;
    generation_id?: string;
    status?: string;
    video?: { url?: string };
    message?: string;
    error?: { message?: string; data?: { kind?: string } };
  };

  if (!createResp.ok) {
    const msg = createData.message || createData.error?.message || `AIML HTTP ${createResp.status}`;
    if (
      createResp.status === 402 ||
      createResp.status === 403 ||
      msg.toLowerCase().includes('funds') ||
      createData.error?.data?.kind === 'err_insufficent_credits'
    ) {
      throw new VideoGenerationError(
        `Tài khoản AIML API (${params.rawModelId}) đã hết số dư (out of funds). Vui lòng nạp thêm tại aimlapi.com/app/billing hoặc chọn AnyModel / chế độ Tự động!`,
        402
      );
    }
    throw new VideoGenerationError(`AIML API (${params.rawModelId}): ${msg}`, 503);
  }

  if (createData.video?.url) {
    return {
      videoUrl: createData.video.url,
      modelUsed: `AIML API · ${params.rawModelId}`,
    };
  }

  const genId = createData.id || createData.generation_id;
  if (!genId) {
    throw new VideoGenerationError(`AIML API (${params.rawModelId}) không trả về mã tác vụ.`, 502);
  }

  for (let i = 0; i < 40; i++) {
    await new Promise((r) => setTimeout(r, 4000));
    params.onProgress(Math.min(92, 20 + i * 2));
    const pollResp = await fetch(
      `${baseRoot}/v2/video/generations?generation_id=${encodeURIComponent(genId)}`,
      { headers: { Authorization: `Bearer ${apiKey}` } }
    );
    if (!pollResp.ok) continue;
    const pollJson = (await pollResp.json().catch(() => ({}))) as {
      status?: string;
      video?: { url?: string };
      error?: { message?: string };
    };
    if (pollJson.video?.url) {
      return {
        videoUrl: pollJson.video.url,
        modelUsed: `AIML API · ${params.rawModelId}`,
      };
    }
    if (pollJson.status === 'error' || pollJson.status === 'failed') {
      throw new VideoGenerationError(
        pollJson.error?.message || `AIML API (${params.rawModelId}) tạo video thất bại.`,
        502
      );
    }
  }

  throw new VideoGenerationError(`AIML API (${params.rawModelId}) quá thời gian chờ.`, 504);
}

async function runVideoPipeline(
  jobId: string,
  userId: string,
  requestedModel: VideoModelId,
  prompt: string,
  aspectRatio: VideoAspectRatio,
  referenceImage?: { buffer: Buffer; mimeType: string; originalName: string }
): Promise<void> {
  const db = getDb();
  const job = db.videos.find((v) => v.id === jobId);
  if (!job) return;

  const updateJob = (patch: Partial<GeneratedVideoItem>) => {
    const currentDb = getDb();
    const target = currentDb.videos.find((v) => v.id === jobId);
    if (!target) return;
    Object.assign(target, patch, { updatedAt: new Date().toISOString() });
    saveDb(currentDb);
  };

  try {
    updateJob({ status: 'processing', progress: 15 });

    const candidates: VideoModelId[] =
      requestedModel === 'auto'
        ? [
            'anymodel:xai/grok-imagine-video',
            'hf:Wan-AI/Wan2.2-TI2V-5B',
            'hf:Wan-AI/Wan2.2-T2V-A14B',
            'hf:Wan-AI/Wan2.1-T2V-1.3B',
            'xpl:veo-3.1-fast-generate-preview',
            'xpl:grok-imagine-video-1.5-lite',
            'ltx:ltx-2-3-fast',
            'hf:tencent/HunyuanVideo',
            'gemini:veo',
          ]
        : [requestedModel];

    const errors: string[] = [];
    let result: { videoUrl: string; modelUsed: string } | null = null;

    for (const candidate of candidates) {
      try {
        if (candidate.startsWith('anymodel:')) {
          const rawId = candidate.replace('anymodel:', '');
          result = await callAnyModelVideo({
            rawModelId: rawId,
            prompt,
            aspectRatio,
            referenceImage,
            onProgress: (p) => updateJob({ progress: p }),
          });
          break;
        }
        if (candidate.startsWith('aiml:')) {
          const rawId = candidate.replace('aiml:', '');
          result = await callAimlVideo({
            rawModelId: rawId,
            prompt,
            aspectRatio,
            referenceImage,
            onProgress: (p) => updateJob({ progress: p }),
          });
          break;
        }
        if (candidate.startsWith('hf:')) {
          const hfModel = candidate.replace('hf:', '');
          result = await callHuggingFaceVideo({
            hfModel,
            prompt,
            aspectRatio,
            referenceImage,
          });
          break;
        }
        if (candidate.startsWith('xpl:')) {
          const xplModel = candidate.replace('xpl:', '');
          result = await callXplVideo({
            xplModel,
            prompt,
            aspectRatio,
            onProgress: (p) => updateJob({ progress: p }),
          });
          break;
        }
        if (candidate.startsWith('ltx:')) {
          result = await callLtxV2Video({
            prompt,
            aspectRatio,
            referenceImage,
            onProgress: (p) => updateJob({ progress: p }),
          });
          break;
        }
        if (candidate === 'gemini:veo') {
          result = await callGeminiVeoVideo({
            prompt,
            aspectRatio,
            referenceImage,
            onProgress: (p) => updateJob({ progress: p }),
          });
          break;
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        errors.push(msg);
      }
    }

    if (!result) {
      const missingNotes: string[] = [];
      if (!getAnyModelApiKey()) missingNotes.push('ANYMODEL_API_KEY');
      if (!getHfToken()) missingNotes.push('HF_TOKEN (Hugging Face Video)');
      if (!getGeminiApiKey()) missingNotes.push('GEMINI_API_KEY (Gemini Veo)');
      if (!getXplApiKey()) missingNotes.push('XPL_API_KEY (Experiential Labs)');
      if (!getLtxApiKey()) missingNotes.push('LTX_API_KEY');
      if (!getAimlApiKey()) missingNotes.push('AIML_API_KEY');

      const missingPrefix =
        missingNotes.length > 0 ? ` (${missingNotes.join(', ')})` : '';
      const finalMsg = `Không thể tạo video từ API thật${missingPrefix}. ${errors[0] || ''} Lượt tạo video hôm nay của bạn chưa bị trừ.`.trim();

      updateJob({
        status: 'failed',
        progress: 0,
        errorMessage: finalMsg,
      });

      const currentUser = getDb().users.find((u) => u.id === userId || u.uid === userId);
      recordActivityLog({
        uid: currentUser?.uid || userId,
        username: currentUser?.username || 'user',
        action: 'video',
        detail: `Thất bại (không trừ lượt): ${prompt.slice(0, 80)}`,
        status: 'failed',
      });
      return;
    }

    // Success! Atomically increment user's daily video quota (max 5/day, server UTC+7)
    const latestDb = getDb();
    const userRecord = latestDb.users.find((u) => u.id === userId || u.uid === userId);
    if (userRecord) {
      incrementUserVideoQuota(userRecord);
      recordActivityLog({
        uid: userRecord.uid || userRecord.id,
        username: userRecord.username,
        action: 'video',
        detail: `Tạo video 5s/480p (${aspectRatio}) thành công: ${prompt.slice(0, 70)}`,
        status: 'success',
      });
    }

    updateJob({
      status: 'completed',
      progress: 100,
      videoUrl: result.videoUrl,
      modelUsed: result.modelUsed,
    });
  } finally {
    activeUserLocks.delete(userId);
  }
}

export function startVideoGenerationJob(params: {
  user: StoredUser;
  prompt: string;
  model?: VideoModelId;
  aspectRatio?: unknown;
  referenceImage?: { buffer: Buffer; mimeType: string; originalName: string };
}): GeneratedVideoItem {
  const userKey = params.user.uid || params.user.id;
  if (activeUserLocks.has(userKey)) {
    throw new VideoGenerationError(
      'Bạn đang có một yêu cầu tạo video đang xử lý. Vui lòng chờ hoàn tất trước khi tạo tiếp.',
      429
    );
  }

  const quota = getUserVideoQuota(params.user);
  if (quota.remaining <= 0) {
    throw new VideoGenerationError(
      'Bạn đã sử dụng hết 5 lượt tạo video hôm nay. Vui lòng quay lại vào ngày mai.',
      429
    );
  }

  const cleanPrompt = params.prompt.trim();
  if (!cleanPrompt) {
    throw new VideoGenerationError('Vui lòng nhập mô tả video (prompt).', 400);
  }

  // Strictly enforce 5s duration and 480p resolution regardless of client input
  const safeRatio = normalizeVideoAspectRatio(params.aspectRatio);
  const requestedModel: VideoModelId = params.model || 'auto';
  const nowIso = new Date().toISOString();
  const dateKey = getTodayDateKey();

  const job: GeneratedVideoItem = {
    id: `vid_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
    uid: userKey,
    prompt: cleanPrompt.slice(0, 1950),
    modelUsed: requestedModel,
    aspectRatio: safeRatio,
    duration: VIDEO_FIXED_DURATION_SECONDS,
    resolution: VIDEO_FIXED_RESOLUTION,
    status: 'queued',
    progress: 5,
    referenceImageName: params.referenceImage?.originalName,
    dateKey,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  const db = getDb();
  db.videos.unshift(job);
  if (db.videos.length > 300) {
    db.videos = db.videos.slice(0, 300);
  }
  saveDb(db);

  activeUserLocks.add(userKey);
  // Launch async pipeline without blocking the POST response
  void runVideoPipeline(
    job.id,
    params.user.id,
    requestedModel,
    cleanPrompt,
    safeRatio,
    params.referenceImage
  );

  return job;
}

export function getVideoJobForUser(jobId: string, user: StoredUser): GeneratedVideoItem | null {
  const db = getDb();
  const userKeys = new Set([user.id, user.uid].filter(Boolean));
  return db.videos.find((v) => v.id === jobId && userKeys.has(v.uid)) ?? null;
}

export function listUserVideos(user: StoredUser): GeneratedVideoItem[] {
  const db = getDb();
  const userKeys = new Set([user.id, user.uid].filter(Boolean));
  return db.videos.filter((v) => userKeys.has(v.uid));
}

export function getVideoApiDiagnostic(): {
  anymodelConfigured: boolean;
  aimlConfigured: boolean;
  hfConfigured: boolean;
  ltxConfigured: boolean;
  geminiConfigured: boolean;
  xplConfigured: boolean;
} {
  return {
    anymodelConfigured: Boolean(getAnyModelApiKey()),
    aimlConfigured: Boolean(getAimlApiKey()),
    hfConfigured: Boolean(getHfToken()),
    ltxConfigured: Boolean(getLtxApiKey()),
    geminiConfigured: Boolean(getGeminiApiKey()),
    xplConfigured: Boolean(getXplApiKey()),
  };
}
