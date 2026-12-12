import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import multer from 'multer';
import { verifyFirebaseBearerToken, getFirebaseAppletConfig } from './server/firebaseAuth.ts';
import {
  AiModelError,
  generateAiImage,
  generateChatReply,
  getChatAndImageApiDiagnostics,
  type ConversationTurn,
  type UploadedAttachment,
} from './server/gemini.ts';
import {
  UPLOADS_DIR,
  addMediaComment,
  createSession,
  findSession,
  getDb,
  getUserImageQuota,
  getUserQuota,
  getUserVideoQuota,
  hashPassword,
  incrementUserImageQuota,
  incrementUserQuota,
  recordActivityLog,
  removeSession,
  saveDb,
  toPublicUser,
  upsertFirebaseUserInStore,
  verifyPassword,
  type StoredUser,
} from './server/store.ts';
import {
  VideoGenerationError,
  getVideoApiDiagnostic,
  getVideoJobForUser,
  listUserVideos,
  startVideoGenerationJob,
} from './server/video.ts';
import type {
  AIModelItem,
  AdminUserSummary,
  ApiHealthItem,
  ChatModelId,
  GalleryMediaItem,
  ImageModelId,
  ToolItem,
  ToolSuggestion,
  VideoModelId,
} from './src/shared/types.ts';
import {
  CHAT_MODEL_OPTIONS,
  DAILY_CHAT_LIMIT,
  DAILY_IMAGE_LIMIT,
  DAILY_VIDEO_LIMIT,
  IMAGE_MODEL_OPTIONS,
  VIDEO_MODEL_OPTIONS,
  getTimeUntilNextResetUtc7,
  getTodayDateKey,
  resolveImageGenerationPrompt,
  validateAndNormalizeToolInput,
} from './src/shared/logic.ts';

const ADMIN_PASSCODE = process.env.ADMIN_PASSWORD || '1234567huy';
const PORT = Number(process.env.PORT || 3000);

function extractToken(req: Request, headerName: 'authorization' | 'x-admin-token'): string | undefined {
  if (headerName === 'authorization') {
    const raw = req.headers.authorization;
    if (raw && raw.startsWith('Bearer ')) {
      return raw.slice(7).trim();
    }
    return undefined;
  }
  const val = req.headers['x-admin-token'];
  return typeof val === 'string' ? val.trim() : undefined;
}

async function getAuthContext(req: Request): Promise<{
  user: StoredUser | null;
  isAdmin: boolean;
  userToken?: string;
  adminToken?: string;
}> {
  const userToken = extractToken(req, 'authorization');
  const adminToken = extractToken(req, 'x-admin-token');
  const adminSession = findSession(adminToken);

  let user: StoredUser | null = null;
  let firebaseIsAdmin = false;

  if (userToken && userToken.includes('.')) {
    const verified = await verifyFirebaseBearerToken(userToken);
    if (verified) {
      firebaseIsAdmin = verified.isCustomClaimAdmin || verified.isBootstrappedAdmin;
      user = upsertFirebaseUserInStore({
        uid: verified.uid,
        email: verified.email,
        username: verified.name,
        emailVerified: verified.emailVerified,
        isAdmin: firebaseIsAdmin,
      });
    }
  }

  let legacySessionAdmin = false;
  if (!user && userToken) {
    const userSession = findSession(userToken);
    const db = getDb();
    user =
      userSession?.userId ? db.users.find((u) => u.id === userSession.userId) ?? null : null;
    legacySessionAdmin = Boolean(userSession?.isAdmin);
  }

  const isAdmin = Boolean(
    adminSession?.isAdmin ||
      legacySessionAdmin ||
      firebaseIsAdmin ||
      user?.role === 'admin'
  );

  return { user, isAdmin, userToken, adminToken };
}

function buildMonogramSvg(domain: string): string {
  const clean = (domain || 'AI').replace(/^www\./, '');
  const letter = (clean[0] || 'A').toUpperCase();
  const hue = [...clean].reduce((acc, ch) => acc + ch.charCodeAt(0), 0) % 360;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="hsl(${hue}, 70%, 52%)" />
        <stop offset="100%" stop-color="hsl(${(hue + 45) % 360}, 75%, 38%)" />
      </linearGradient>
    </defs>
    <rect width="64" height="64" rx="14" fill="url(#g)" />
    <text x="32" y="42" text-anchor="middle" font-family="system-ui, sans-serif" font-size="30" font-weight="700" fill="#ffffff">${letter}</text>
  </svg>`;
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    getDb();
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').slice(0, 10) || '.bin';
    const unique = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
    cb(null, unique);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 500 * 1024 * 1024 },
});

const chatUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 40 * 1024 * 1024, files: 5 },
});

const videoRefUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024, files: 1 },
});

function buildApiHealthList(): ApiHealthItem[] {
  const ai = getChatAndImageApiDiagnostics();
  const video = getVideoApiDiagnostic();
  const fbCfg = getFirebaseAppletConfig();

  return [
    {
      id: 'firebase',
      name: 'Firebase Auth & Cloud Firestore',
      category: 'firebase',
      configured: Boolean(fbCfg?.projectId),
      status: fbCfg?.projectId ? 'ok' : 'unconfigured',
      detail: fbCfg?.projectId
        ? `Project ${fbCfg.projectId} · DB ${fbCfg.firestoreDatabaseId || '(default)'}`
        : 'Chưa cấu hình firebase-applet-config.json',
    },
    {
      id: 'pollinations',
      name: 'Pollinations AI (Chat & Tạo ảnh FLUX/MAI)',
      category: 'chat',
      configured: ai.hasPollinations,
      status: ai.hasPollinations ? 'ok' : 'unconfigured',
      detail: ai.hasPollinations
        ? 'Đã cấu hình POLLINATIONS_API_KEY (Chat & Image hoạt động trực tiếp)'
        : 'Chưa cấu hình POLLINATIONS_API_KEY',
    },
    {
      id: 'anymodel',
      name: 'AnyModel Gateway (91 Chat · 20 Image · 14 Video)',
      category: 'video',
      configured: ai.hasAnyModel || video.anymodelConfigured,
      status: ai.hasAnyModel ? 'ok' : 'unconfigured',
      detail: ai.hasAnyModel
        ? 'Đã cấu hình ANYMODEL_API_KEY (Chat, FLUX/Seedream/Grok Image & Grok/Seedance/Kling Video)'
        : 'Chưa cấu hình ANYMODEL_API_KEY',
    },
    {
      id: 'freemodel',
      name: 'FreeModel Gateway (6 Chat · sunburst-2.5 Image)',
      category: 'chat',
      configured: ai.hasFreeModel,
      status: ai.hasFreeModel ? 'ok' : 'unconfigured',
      detail: ai.hasFreeModel
        ? 'Đã cấu hình FREEMODEL_API_KEY (6 model chat miễn phí; tạo ảnh sunburst-2.5 cần số dư)'
        : 'Chưa cấu hình FREEMODEL_API_KEY',
    },
    {
      id: 'bansos',
      name: 'Bansos AI Gateway (10 Flagship Chat Models)',
      category: 'chat',
      configured: ai.hasBansos,
      status: ai.hasBansos ? 'ok' : 'unconfigured',
      detail: ai.hasBansos
        ? 'Đã cấu hình BANSOS_API_KEY (Claude 5.2/5.5, GPT-6.2, Gemini 4, Qwen4, GLM-5.4, Kimi K3.1...)'
        : 'Chưa cấu hình BANSOS_API_KEY',
    },
    {
      id: 'numes',
      name: 'Numes AI Gateway (316 Chat Models)',
      category: 'chat',
      configured: ai.hasNumes,
      status: ai.hasNumes ? 'ok' : 'unconfigured',
      detail: ai.hasNumes
        ? 'Đã cấu hình NUMES_API_KEY (316 model đã đồng bộ; 2 model :free chạy trực tiếp, model trả phí cần credit)'
        : 'Chưa cấu hình NUMES_API_KEY',
    },
    {
      id: 'llmflux',
      name: 'LLMFlux Gateway (48 Chat Models)',
      category: 'chat',
      configured: ai.hasLlmFlux,
      status: ai.hasLlmFlux ? 'ok' : 'unconfigured',
      detail: ai.hasLlmFlux
        ? 'Đã cấu hình LLMFLUX_API_KEY (48 model chat, auto & GPT-6/Claude/Gemini/DeepSeek)'
        : 'Chưa cấu hình LLMFLUX_API_KEY',
    },
    {
      id: 'aiml',
      name: 'AIML API Gateway (365 Chat · 130 Image · 206 Video)',
      category: 'video',
      configured: ai.hasAiml || video.aimlConfigured,
      status: ai.hasAiml ? 'limited' : 'unconfigured',
      detail: ai.hasAiml
        ? 'Đã cấu hình AIML_API_KEY (701 model đã đồng bộ; tài khoản cần nạp thêm số dư tại aimlapi.com/app/billing)'
        : 'Chưa cấu hình AIML_API_KEY',
    },
    {
      id: 'xpl',
      name: 'Experiential Labs (Chat, Image & Video Gateway)',
      category: 'video',
      configured: ai.hasXpl || video.xplConfigured,
      status: ai.hasXpl ? 'limited' : 'unconfigured',
      detail: ai.hasXpl
        ? 'Đã cấu hình XPL_API_KEY (323 model đã đồng bộ; cần xác minh thẻ $1 tạm giữ tại platform.experientiallabs.ai để gọi inference)'
        : 'Chưa cấu hình XPL_API_KEY',
    },
    {
      id: 'groq',
      name: 'Groq API (Chat & SVG AI)',
      category: 'chat',
      configured: ai.hasGroq,
      status: ai.hasGroq ? 'ok' : 'unconfigured',
      detail: ai.hasGroq ? 'Đã cấu hình GROQ_API_KEY' : 'Thiếu GROQ_API_KEY',
    },
    {
      id: 'openrouter',
      name: 'OpenRouter API (Chat, VL & Image)',
      category: 'chat',
      configured: ai.hasOpenRouter,
      status: ai.hasOpenRouter ? 'ok' : 'unconfigured',
      detail: ai.hasOpenRouter
        ? 'Đã cấu hình OPENROUTER_API_KEY (Free chat OK; image raster cần số dư $1+)'
        : 'Thiếu OPENROUTER_API_KEY',
    },
    {
      id: 'gemini',
      name: 'Gemini API (Chat, Vision & Veo)',
      category: 'chat',
      configured: ai.hasGemini,
      status: ai.hasGemini ? 'ok' : 'unconfigured',
      detail: ai.hasGemini ? 'Đã cấu hình GEMINI_API_KEY' : 'Chưa đặt GEMINI_API_KEY trong môi trường',
    },
    {
      id: 'deepai',
      name: 'DeepAI Text2Img API',
      category: 'image',
      configured: ai.hasDeepAi,
      status: ai.hasDeepAi ? 'limited' : 'unconfigured',
      detail: ai.hasDeepAi
        ? 'Đã gắn DEEPAI_API_KEY (key hiện tại yêu cầu gói Pro 402 khi gọi trực tiếp)'
        : 'Chưa cấu hình DEEPAI_API_KEY',
    },
    {
      id: 'hf-video',
      name: 'Hugging Face Inference (FLUX & Wan/Hunyuan Video)',
      category: 'video',
      configured: video.hfConfigured,
      status: video.hfConfigured ? 'ok' : 'unconfigured',
      detail: video.hfConfigured ? 'Đã cấu hình HF_TOKEN' : 'Chưa cấu hình HF_TOKEN',
    },
    {
      id: 'ltx-video',
      name: 'Video API (LTX / VIDEO_API_KEY)',
      category: 'video',
      configured: video.ltxConfigured,
      status: video.ltxConfigured ? 'auth_failed' : 'unconfigured',
      detail: video.ltxConfigured
        ? 'Đã có VIDEO_API_KEY trong môi trường nhưng chưa xác thực được với endpoint Video công khai'
        : 'Chưa cấu hình LTX_API_KEY / VIDEO_API_KEY hợp lệ',
    },
  ];
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '25mb' }));
  app.use(express.urlencoded({ extended: true, limit: '25mb' }));

  getDb();
  app.use('/uploads', express.static(UPLOADS_DIR));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.status(200).json({ ok: true, port: PORT, env: process.env.NODE_ENV || 'development' });
  });

  // Favicon proxy
  app.get('/api/favicon', async (req: Request, res: Response) => {
    const domain = typeof req.query.domain === 'string' ? req.query.domain.trim() : '';
    if (!domain || !/^[a-zA-Z0-9.-]+$/.test(domain)) {
      res.setHeader('Content-Type', 'image/svg+xml');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.send(buildMonogramSvg('AI'));
      return;
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2500);
      const upstream = await fetch(
        `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`,
        { signal: controller.signal }
      );
      clearTimeout(timer);

      if (upstream.ok) {
        const contentType = upstream.headers.get('content-type') || 'image/png';
        const arrayBuf = await upstream.arrayBuffer();
        if (arrayBuf.byteLength > 100) {
          res.setHeader('Content-Type', contentType);
          res.setHeader('Cache-Control', 'public, max-age=86400');
          res.send(Buffer.from(arrayBuf));
          return;
        }
      }
    } catch {
      // Fallback below
    }

    res.setHeader('Content-Type', 'image/svg+xml');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.send(buildMonogramSvg(domain));
  });

  // -------- PUBLIC SYSTEM NOTICES --------
  app.get('/api/system/notices', (_req: Request, res: Response) => {
    const db = getDb();
    res.json({ notices: db.notices });
  });

  // -------- AUTH ENDPOINTS (Firebase + Legacy compatibility) --------
  app.post('/api/auth/firebase-sync', async (req: Request, res: Response) => {
    const token = extractToken(req, 'authorization');
    const verified = await verifyFirebaseBearerToken(token);
    if (!verified) {
      res.status(401).json({ error: 'Token Firebase không hợp lệ hoặc đã hết hạn.' });
      return;
    }

    const requestedUsername =
      typeof req.body?.username === 'string' ? req.body.username.trim() : undefined;
    const isAdmin = verified.isCustomClaimAdmin || verified.isBootstrappedAdmin;
    const user = upsertFirebaseUserInStore({
      uid: verified.uid,
      email: verified.email,
      username: requestedUsername || verified.name,
      emailVerified: verified.emailVerified,
      isAdmin,
    });

    if (user.disabled) {
      res.status(403).json({
        error: 'Tài khoản của bạn đã bị tạm khóa bởi quản trị viên.',
      });
      return;
    }

    recordActivityLog({
      uid: user.uid || user.id,
      username: user.username,
      action: 'auth',
      detail: 'Đăng nhập qua Firebase Auth',
      status: 'success',
    });

    res.json({
      user: toPublicUser(user),
      quota: getUserQuota(user),
      imageQuota: getUserImageQuota(user),
      videoQuota: getUserVideoQuota(user),
      videoResetInfo: getTimeUntilNextResetUtc7(),
      likedToolIds: user.likedToolIds,
      isAdmin: isAdmin || user.role === 'admin',
    });
  });

  app.post('/api/auth/register', (req: Request, res: Response) => {
    const { username, email, password } = req.body ?? {};
    const cleanUser = typeof username === 'string' ? username.trim() : '';
    const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
    const cleanPass = typeof password === 'string' ? password : '';

    if (cleanUser.length < 3) {
      res.status(400).json({ error: 'Tên đăng nhập phải có ít nhất 3 ký tự.' });
      return;
    }
    if (!cleanEmail.includes('@') || !cleanEmail.includes('.')) {
      res.status(400).json({ error: 'Email không hợp lệ.' });
      return;
    }
    if (cleanPass.length < 6) {
      res.status(400).json({ error: 'Mật khẩu phải có ít nhất 6 ký tự.' });
      return;
    }

    const db = getDb();
    const duplicate = db.users.find(
      (u) =>
        u.username.toLowerCase() === cleanUser.toLowerCase() ||
        u.email.toLowerCase() === cleanEmail
    );
    if (duplicate) {
      res.status(409).json({ error: 'Tên đăng nhập hoặc email đã được sử dụng.' });
      return;
    }

    const { hash, salt } = hashPassword(cleanPass);
    const newUser: StoredUser = {
      id: `usr-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      username: cleanUser,
      email: cleanEmail,
      passwordHash: hash,
      salt,
      role: 'user',
      disabled: false,
      authProvider: 'legacy',
      createdAt: new Date().toISOString(),
      likedToolIds: [],
      usageByDate: {},
      imageUsageByDate: {},
      videoUsageByDate: {},
      totalImages: 0,
      totalVideos: 0,
    };
    db.users.push(newUser);
    saveDb(db);

    const session = createSession({ userId: newUser.id, isAdmin: false });
    res.status(201).json({
      token: session.token,
      user: toPublicUser(newUser),
      quota: getUserQuota(newUser),
      imageQuota: getUserImageQuota(newUser),
      videoQuota: getUserVideoQuota(newUser),
      videoResetInfo: getTimeUntilNextResetUtc7(),
      likedToolIds: newUser.likedToolIds,
    });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const { identifier, password } = req.body ?? {};
    const cleanId = typeof identifier === 'string' ? identifier.trim().toLowerCase() : '';
    const cleanPass = typeof password === 'string' ? password : '';

    if (!cleanId || !cleanPass) {
      res.status(400).json({ error: 'Vui lòng nhập đầy đủ tên đăng nhập/email và mật khẩu.' });
      return;
    }

    const db = getDb();
    const user = db.users.find(
      (u) => u.username.toLowerCase() === cleanId || u.email.toLowerCase() === cleanId
    );
    if (!user || !verifyPassword(cleanPass, user.salt, user.passwordHash)) {
      res.status(401).json({ error: 'Tên đăng nhập/email hoặc mật khẩu không đúng.' });
      return;
    }

    if (user.disabled) {
      res.status(403).json({
        error: 'Tài khoản của bạn đã bị tạm khóa bởi quản trị viên.',
      });
      return;
    }

    const session = createSession({ userId: user.id, isAdmin: user.role === 'admin' });
    res.json({
      token: session.token,
      user: toPublicUser(user),
      quota: getUserQuota(user),
      imageQuota: getUserImageQuota(user),
      videoQuota: getUserVideoQuota(user),
      videoResetInfo: getTimeUntilNextResetUtc7(),
      likedToolIds: user.likedToolIds,
    });
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    const token = extractToken(req, 'authorization');
    if (token && !token.includes('.')) removeSession(token);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', async (req: Request, res: Response) => {
    const { user, isAdmin } = await getAuthContext(req);
    if (user?.disabled) {
      res.status(403).json({
        error: 'Tài khoản của bạn đã bị tạm khóa bởi quản trị viên.',
        user: null,
        quota: { limit: DAILY_CHAT_LIMIT, used: 0, remaining: 0, date: '' },
        imageQuota: { limit: DAILY_IMAGE_LIMIT, used: 0, remaining: 0, date: '' },
        videoQuota: { limit: DAILY_VIDEO_LIMIT, used: 0, remaining: 0, date: '' },
        likedToolIds: [],
        isAdmin: false,
      });
      return;
    }
    res.json({
      user: user ? toPublicUser(user) : null,
      quota: user ? getUserQuota(user) : { limit: DAILY_CHAT_LIMIT, used: 0, remaining: 0, date: '' },
      imageQuota: user
        ? getUserImageQuota(user)
        : { limit: DAILY_IMAGE_LIMIT, used: 0, remaining: 0, date: '' },
      videoQuota: user
        ? getUserVideoQuota(user)
        : { limit: DAILY_VIDEO_LIMIT, used: 0, remaining: 0, date: '' },
      videoResetInfo: getTimeUntilNextResetUtc7(),
      likedToolIds: user ? user.likedToolIds : [],
      isAdmin,
    });
  });

  // -------- ADMIN AUTH --------
  app.post('/api/admin/login', (req: Request, res: Response) => {
    const { code } = req.body ?? {};
    const submitted = typeof code === 'string' ? code.trim() : '';
    if (!submitted || submitted !== ADMIN_PASSCODE) {
      res.status(401).json({ error: 'Mã quản trị viên không chính xác.' });
      return;
    }
    const session = createSession({ isAdmin: true });
    res.json({ adminToken: session.token, isAdmin: true });
  });

  app.post('/api/admin/logout', (req: Request, res: Response) => {
    const token = extractToken(req, 'x-admin-token');
    if (token) removeSession(token);
    res.json({ ok: true });
  });

  // -------- CATALOG & INTERACTIONS --------
  app.get('/api/tools', (_req: Request, res: Response) => {
    const db = getDb();
    res.json({ tools: db.tools, models: db.models });
  });

  app.post('/api/tools/:id/visit', (req: Request, res: Response) => {
    const db = getDb();
    const tool = db.tools.find((t) => t.id === req.params.id);
    if (!tool) {
      res.status(404).json({ error: 'Không tìm thấy công cụ.' });
      return;
    }
    tool.visits = (tool.visits ?? 0) + 1;
    saveDb(db);
    res.json({ id: tool.id, visits: tool.visits });
  });

  app.post('/api/tools/:id/like', async (req: Request, res: Response) => {
    const { user } = await getAuthContext(req);
    const db = getDb();
    const tool = db.tools.find((t) => t.id === req.params.id);
    if (!tool) {
      res.status(404).json({ error: 'Không tìm thấy công cụ.' });
      return;
    }
    if (user) {
      const idx = user.likedToolIds.indexOf(tool.id);
      const liked = idx === -1;
      if (liked) {
        user.likedToolIds.push(tool.id);
        tool.likesCount = (tool.likesCount ?? 0) + 1;
      } else {
        user.likedToolIds.splice(idx, 1);
        tool.likesCount = Math.max(0, (tool.likesCount ?? 1) - 1);
      }
      saveDb(db);
      res.json({ liked, likedToolIds: user.likedToolIds, likesCount: tool.likesCount });
      return;
    }
    const wantLike = Boolean(req.body?.liked);
    tool.likesCount = Math.max(0, (tool.likesCount ?? 0) + (wantLike ? 1 : -1));
    saveDb(db);
    res.json({ liked: wantLike, likesCount: tool.likesCount });
  });

  app.post('/api/suggestions', (req: Request, res: Response) => {
    const { name, category, url, note } = req.body ?? {};
    const cleanName = typeof name === 'string' ? name.trim() : '';
    const cleanCat = typeof category === 'string' ? category.trim() : 'AI tạo video';
    const cleanUrl = typeof url === 'string' ? url.trim() : '';
    const cleanNote = typeof note === 'string' ? note.trim() : '';

    if (!cleanName || !cleanUrl) {
      res.status(400).json({ error: 'Vui lòng nhập tên công cụ và đường dẫn trang.' });
      return;
    }

    const db = getDb();
    const suggestion: ToolSuggestion = {
      id: `sug-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      name: cleanName,
      category: cleanCat,
      url: cleanUrl,
      note: cleanNote,
      createdAt: new Date().toISOString(),
      status: 'pending',
    };
    db.suggestions.unshift(suggestion);
    saveDb(db);
    res.status(201).json({ suggestion });
  });

  // -------- CHAT AI & IMAGE GENERATION --------
  const handleChatUpload = (
    req: Request,
    res: Response,
    next: (err?: unknown) => void
  ) => {
    chatUpload.array('files', 5)(req, res, (err: unknown) => {
      if (err) {
        const message =
          err instanceof Error
            ? err.message
            : 'Tệp đính kèm vượt quá giới hạn cho phép (tối đa 5 tệp, 40MB/tệp).';
        res.status(400).json({ error: message });
        return;
      }
      next();
    });
  };

  app.post('/api/chat', handleChatUpload, async (req: Request, res: Response) => {
    const { user } = await getAuthContext(req);
    if (!user) {
      res.status(401).json({
        error: 'Bạn cần đăng nhập tài khoản AiNawyin để sử dụng Chat AI.',
        requireAuth: true,
      });
      return;
    }
    if (user.disabled) {
      res.status(403).json({
        error: 'Tài khoản của bạn đã bị khóa bởi quản trị viên.',
      });
      return;
    }

    const quota = getUserQuota(user);
    if (quota.remaining <= 0) {
      res.status(429).json({
        error: `Bạn đã dùng hết ${DAILY_CHAT_LIMIT}/${DAILY_CHAT_LIMIT} lượt Trò chuyện AI hôm nay. Vui lòng quay lại vào ngày mai.`,
        quota,
      });
      return;
    }

    const body = (req.body ?? {}) as {
      message?: unknown;
      history?: unknown;
      model?: unknown;
    };

    const prompt = typeof body.message === 'string' ? body.message.trim() : '';

    const rawFiles = Array.isArray(req.files)
      ? (req.files as Express.Multer.File[])
      : [];
    const attachments: UploadedAttachment[] = rawFiles.map((file) => ({
      originalName: file.originalname || 'attachment.bin',
      mimeType: file.mimetype || 'application/octet-stream',
      buffer: file.buffer,
      size: file.size || file.buffer.length,
    }));

    if (!prompt && attachments.length === 0) {
      res.status(400).json({ error: 'Vui lòng nhập nội dung câu hỏi hoặc đính kèm ảnh/video/tệp.' });
      return;
    }

    let parsedHistory: unknown = body.history;
    if (typeof parsedHistory === 'string') {
      try {
        parsedHistory = JSON.parse(parsedHistory);
      } catch {
        parsedHistory = [];
      }
    }

    const safeHistory: ConversationTurn[] = Array.isArray(parsedHistory)
      ? parsedHistory
          .filter(
            (h): h is ConversationTurn =>
              Boolean(h) &&
              (h.role === 'user' || h.role === 'model') &&
              typeof h.text === 'string' &&
              h.text.trim().length > 0
          )
          .slice(-10)
      : [];

    const validModels = new Set<ChatModelId>(CHAT_MODEL_OPTIONS.map((m) => m.id));
    const requestedModel: ChatModelId =
      typeof body.model === 'string' && validModels.has(body.model as ChatModelId)
        ? (body.model as ChatModelId)
        : 'auto';

    try {
      const result = await generateChatReply(prompt, safeHistory, {
        model: requestedModel,
        attachments,
      });
      const updatedQuota = incrementUserQuota(user);
      recordActivityLog({
        uid: user.uid || user.id,
        username: user.username,
        action: 'chat',
        detail: `Chat (${result.modelUsed}): ${prompt.slice(0, 70) || `${attachments.length} tệp`}`,
        status: 'success',
      });
      res.json({
        reply: result.reply,
        modelUsed: result.modelUsed,
        switchedNotice: result.switchedNotice,
        quota: updatedQuota,
        imageQuota: getUserImageQuota(user),
      });
    } catch (err) {
      if (err instanceof AiModelError) {
        const status =
          err.code === 'UNSUPPORTED_ATTACHMENT'
            ? 400
            : err.code === 'QUOTA_OR_UNAVAILABLE'
              ? 429
              : 503;
        res.status(status).json({
          error: err.message,
          canSwitchModel: err.canSwitchModel,
          suggestedFallback: 'groq:qwen/qwen3.8-27b',
          quota,
        });
        return;
      }

      res.status(502).json({
        error: 'Không thể kết nối máy chủ AI lúc này. Lượt dùng của bạn chưa bị trừ.',
        canSwitchModel: true,
        suggestedFallback: 'groq:qwen/qwen3.8-27b',
        quota,
      });
    }
  });

  app.post('/api/chat/image', handleChatUpload, async (req: Request, res: Response) => {
    const { user } = await getAuthContext(req);
    if (!user) {
      res.status(401).json({
        error: 'Bạn cần đăng nhập tài khoản AiNawyin để tạo ảnh AI.',
        requireAuth: true,
      });
      return;
    }
    if (user.disabled) {
      res.status(403).json({
        error: 'Tài khoản của bạn đã bị khóa bởi quản trị viên.',
      });
      return;
    }

    const imageQuota = getUserImageQuota(user);
    if (imageQuota.remaining <= 0) {
      res.status(429).json({
        error: `Bạn đã dùng hết ${DAILY_IMAGE_LIMIT}/${DAILY_IMAGE_LIMIT} lượt Tạo ảnh AI hôm nay. Vui lòng quay lại vào ngày mai.`,
        imageQuota,
      });
      return;
    }

    const { prompt, model } = req.body ?? {};
    const rawFiles = Array.isArray(req.files)
      ? (req.files as Express.Multer.File[])
      : [];
    const attachments: UploadedAttachment[] = rawFiles.map((file) => ({
      originalName: file.originalname || 'attachment.bin',
      mimeType: file.mimetype || 'application/octet-stream',
      buffer: file.buffer,
      size: file.size || file.buffer.length,
    }));

    const cleanPrompt = resolveImageGenerationPrompt(
      typeof prompt === 'string' ? prompt : '',
      attachments.map((a) => a.originalName)
    );
    if (!cleanPrompt) {
      res.status(400).json({
        error: 'Vui lòng nhập mô tả hình ảnh hoặc đính kèm ảnh, video, tệp tham chiếu.',
      });
      return;
    }

    const validImageModels = new Set<ImageModelId>(IMAGE_MODEL_OPTIONS.map((m) => m.id));
    const requestedImageModel: ImageModelId =
      typeof model === 'string' && validImageModels.has(model as ImageModelId)
        ? (model as ImageModelId)
        : 'auto';

    try {
      const result = await generateAiImage(cleanPrompt, {
        model: requestedImageModel,
        attachments,
      });
      const updatedImageQuota = incrementUserImageQuota(user);
      recordActivityLog({
        uid: user.uid || user.id,
        username: user.username,
        action: 'image',
        detail: `Tạo ảnh (${result.modelUsed}): ${cleanPrompt.slice(0, 70)}`,
        status: 'success',
      });
      res.json({
        imageUrl: result.imageUrl,
        prompt: cleanPrompt,
        modelUsed: result.modelUsed,
        switchedNotice: result.switchedNotice,
        quota: getUserQuota(user),
        imageQuota: updatedImageQuota,
      });
    } catch (err) {
      if (err instanceof AiModelError) {
        const status = err.code === 'QUOTA_OR_UNAVAILABLE' ? 429 : 503;
        res.status(status).json({
          error: err.message,
          canSwitchModel: err.canSwitchModel,
          imageQuota,
        });
        return;
      }

      res.status(502).json({
        error: 'Không thể kết nối máy chủ tạo ảnh lúc này. Lượt tạo ảnh của bạn chưa bị trừ.',
        canSwitchModel: true,
        imageQuota,
      });
    }
  });

  // -------- VIDEO AI STUDIO (FIXED 5s, 480p, 5/DAY UTC+7) --------
  const handleVideoRefUpload = (
    req: Request,
    res: Response,
    next: (err?: unknown) => void
  ) => {
    videoRefUpload.single('referenceImage')(req, res, (err: unknown) => {
      if (err) {
        res.status(400).json({
          error: 'Ảnh tham chiếu không hợp lệ hoặc vượt quá giới hạn 15MB (hỗ trợ PNG, JPG, WEBP).',
        });
        return;
      }
      next();
    });
  };

  app.get('/api/video/quota', async (req: Request, res: Response) => {
    const { user } = await getAuthContext(req);
    const resetInfo = getTimeUntilNextResetUtc7();
    if (!user) {
      res.json({
        videoQuota: { limit: DAILY_VIDEO_LIMIT, used: 0, remaining: 0, date: getTodayDateKey() },
        resetInfo,
        videos: [],
      });
      return;
    }
    res.json({
      videoQuota: getUserVideoQuota(user),
      resetInfo,
      videos: listUserVideos(user),
    });
  });

  app.post('/api/video/generate', handleVideoRefUpload, async (req: Request, res: Response) => {
    const { user } = await getAuthContext(req);
    if (!user) {
      res.status(401).json({
        error: 'Bạn cần đăng nhập để sử dụng Tạo video AI.',
        requireAuth: true,
      });
      return;
    }
    if (user.disabled) {
      res.status(403).json({
        error: 'Tài khoản của bạn đã bị tạm khóa bởi quản trị viên.',
      });
      return;
    }

    const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt : '';
    const aspectRatio = req.body?.aspectRatio;
    const validVideoModels = new Set<VideoModelId>(VIDEO_MODEL_OPTIONS.map((m) => m.id));
    const model: VideoModelId =
      typeof req.body?.model === 'string' && validVideoModels.has(req.body.model as VideoModelId)
        ? (req.body.model as VideoModelId)
        : 'auto';

    let referenceImage: { buffer: Buffer; mimeType: string; originalName: string } | undefined;
    if (req.file) {
      const mime = (req.file.mimetype || '').toLowerCase();
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(mime)) {
        res.status(400).json({ error: 'Ảnh tham chiếu chỉ hỗ trợ PNG, JPG hoặc WEBP.' });
        return;
      }
      referenceImage = {
        buffer: req.file.buffer,
        mimeType: mime,
        originalName: req.file.originalname || 'reference.png',
      };
    }

    try {
      const job = startVideoGenerationJob({
        user,
        prompt,
        model,
        aspectRatio,
        referenceImage,
      });
      res.status(202).json({
        job,
        videoQuota: getUserVideoQuota(user),
        resetInfo: getTimeUntilNextResetUtc7(),
      });
    } catch (err) {
      if (err instanceof VideoGenerationError) {
        res.status(err.status).json({
          error: err.message,
          videoQuota: getUserVideoQuota(user),
        });
        return;
      }
      res.status(500).json({
        error: 'Không thể khởi tạo tác vụ tạo video.',
        videoQuota: getUserVideoQuota(user),
      });
    }
  });

  app.get('/api/video/status/:jobId', async (req: Request, res: Response) => {
    const { user } = await getAuthContext(req);
    if (!user) {
      res.status(401).json({ error: 'Yêu cầu đăng nhập.' });
      return;
    }
    const job = getVideoJobForUser(req.params.jobId, user);
    if (!job) {
      res.status(404).json({ error: 'Không tìm thấy tác vụ video.' });
      return;
    }
    res.json({
      job,
      videoQuota: getUserVideoQuota(user),
      resetInfo: getTimeUntilNextResetUtc7(),
    });
  });

  // -------- GALLERY (IMAGES & VIDEOS WITH ADMIN APPROVAL) --------
  app.get('/api/gallery', (req: Request, res: Response) => {
    const type = req.query.type === 'video' ? 'video' : req.query.type === 'image' ? 'image' : null;
    const db = getDb();
    const approved = db.media.filter(
      (m) => m.status === 'approved' && (!type || m.type === type)
    );
    const pendingCount = db.media.filter((m) => m.status === 'pending').length;
    res.json({ items: approved, pendingCount });
  });

  app.get('/api/gallery/mine', async (req: Request, res: Response) => {
    const { user } = await getAuthContext(req);
    if (!user) {
      res.json({ items: [] });
      return;
    }
    const type = req.query.type === 'video' ? 'video' : req.query.type === 'image' ? 'image' : null;
    const db = getDb();
    const mine = db.media.filter(
      (m) => m.uploadedBy === user.username && (!type || m.type === type)
    );
    res.json({ items: mine });
  });

  app.post('/api/gallery/upload', upload.single('file'), async (req: Request, res: Response) => {
    const { user, isAdmin } = await getAuthContext(req);
    if (!user && !isAdmin) {
      if (req.file && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      res.status(401).json({ error: 'Vui lòng đăng nhập để gửi ảnh hoặc video.' });
      return;
    }

    const type = req.body?.type === 'video' ? 'video' : 'image';
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const description =
      typeof req.body?.description === 'string' ? req.body.description.trim() : '';
    const externalUrl =
      typeof req.body?.externalUrl === 'string' ? req.body.externalUrl.trim() : '';

    if (!title) {
      if (req.file && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
      res.status(400).json({ error: 'Vui lòng nhập tên cho tệp tải lên.' });
      return;
    }

    let mediaUrl = '';
    let fileName = '';
    if (req.file) {
      mediaUrl = `/uploads/${req.file.filename}`;
      fileName = req.file.originalname || req.file.filename;
    } else if (externalUrl && /^https?:\/\//i.test(externalUrl)) {
      mediaUrl = externalUrl;
      fileName = `${title.toLowerCase().replace(/[^a-z0-9]+/gi, '-')}.${type === 'video' ? 'mp4' : 'png'}`;
    } else {
      res.status(400).json({
        error: `Vui lòng chọn tệp ${type === 'video' ? 'video' : 'ảnh'} hoặc nhập đường dẫn hợp lệ.`,
      });
      return;
    }

    const db = getDb();
    const item: GalleryMediaItem = {
      id: `media-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      type,
      title,
      description,
      url: mediaUrl,
      fileName,
      uploadedBy: isAdmin && !user ? 'nawyin (Quản trị viên)' : user?.username || 'nawyin',
      status: isAdmin ? 'approved' : 'pending',
      createdAt: new Date().toISOString(),
      comments: [],
    };
    db.media.unshift(item);
    saveDb(db);

    res.status(201).json({
      item,
      message: isAdmin
        ? 'Đã đăng trực tiếp lên thư viện.'
        : 'Đã gửi thành công! Đang chờ quản trị viên phê duyệt trước khi hiển thị.',
    });
  });

  app.post('/api/gallery/:id/comments', async (req: Request, res: Response) => {
    const { user, isAdmin } = await getAuthContext(req);
    if (!user && !isAdmin) {
      res.status(401).json({ error: 'Vui lòng đăng nhập để bình luận.' });
      return;
    }
    const text = typeof req.body?.text === 'string' ? req.body.text.trim() : '';
    if (!text) {
      res.status(400).json({ error: 'Nội dung bình luận không được để trống.' });
      return;
    }
    const author = user ? user.username : 'nawyin (Admin)';
    const comment = addMediaComment(req.params.id, author, text);
    if (!comment) {
      res.status(404).json({ error: 'Không tìm thấy nội dung.' });
      return;
    }
    res.status(201).json({ comment });
  });

  // -------- ADMIN ENDPOINTS (RBAC VERIFIED SERVER-SIDE) --------
  app.get('/api/admin/overview', async (req: Request, res: Response) => {
    const { isAdmin } = await getAuthContext(req);
    if (!isAdmin) {
      res.status(403).json({ error: 'Cần xác thực quyền quản trị viên.' });
      return;
    }
    const db = getDb();
    const today = getTodayDateKey();
    const usersSummary: AdminUserSummary[] = db.users.map((u) => ({
      id: u.id,
      uid: u.uid,
      username: u.username,
      email: u.email,
      role: u.role || 'user',
      disabled: Boolean(u.disabled),
      authProvider: u.authProvider || (u.uid ? 'firebase' : 'legacy'),
      createdAt: u.createdAt,
      chatUsedToday: u.usageByDate?.[today] ?? 0,
      imageUsedToday: u.imageUsageByDate?.[today] ?? 0,
      videoUsedToday: u.videoUsageByDate?.[today] ?? 0,
      totalImages: u.totalImages ?? 0,
      totalVideos: u.totalVideos ?? 0,
    }));

    res.json({
      pendingMedia: db.media.filter((m) => m.status === 'pending'),
      approvedMedia: db.media.filter((m) => m.status === 'approved'),
      suggestions: db.suggestions,
      tools: db.tools,
      models: db.models,
      usersCount: db.users.length,
      users: usersSummary,
      apiHealth: buildApiHealthList(),
      notices: db.notices,
      activityLogs: db.activityLogs.slice(0, 60),
      videos: db.videos.slice(0, 30),
    });
  });

  app.post('/api/admin/users/:id/toggle-disable', async (req: Request, res: Response) => {
    const { isAdmin, user: caller } = await getAuthContext(req);
    if (!isAdmin) {
      res.status(403).json({ error: 'Không có quyền quản trị.' });
      return;
    }
    const db = getDb();
    const target = db.users.find((u) => u.id === req.params.id || u.uid === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
      return;
    }
    target.disabled = !Boolean(target.disabled);
    saveDb(db);
    recordActivityLog({
      uid: caller?.uid || 'admin',
      username: caller?.username || 'admin',
      action: 'admin',
      detail: `${target.disabled ? 'Khóa' : 'Mở khóa'} tài khoản ${target.username}`,
      status: 'success',
    });
    res.json({ id: target.id, disabled: target.disabled });
  });

  app.put('/api/admin/notices', async (req: Request, res: Response) => {
    const { isAdmin, user: caller } = await getAuthContext(req);
    if (!isAdmin) {
      res.status(403).json({ error: 'Không có quyền quản trị.' });
      return;
    }
    const db = getDb();
    const body = req.body ?? {};
    db.notices = {
      id: 'notices',
      version: typeof body.version === 'string' && body.version.trim() ? body.version.trim().slice(0, 32) : db.notices.version,
      headline: typeof body.headline === 'string' ? body.headline.trim().slice(0, 160) : db.notices.headline,
      announcement: typeof body.announcement === 'string' ? body.announcement.trim().slice(0, 600) : db.notices.announcement,
      maintenanceMode: Boolean(body.maintenanceMode),
      maintenanceMessage: typeof body.maintenanceMessage === 'string' ? body.maintenanceMessage.trim().slice(0, 400) : '',
      updatedAt: new Date().toISOString(),
    };
    saveDb(db);
    recordActivityLog({
      uid: caller?.uid || 'admin',
      username: caller?.username || 'admin',
      action: 'admin',
      detail: 'Cập nhật thông báo hệ thống / bảo trì',
      status: 'success',
    });
    res.json({ notices: db.notices });
  });

  app.post('/api/admin/media/:id/approve', async (req: Request, res: Response) => {
    const { isAdmin } = await getAuthContext(req);
    if (!isAdmin) {
      res.status(403).json({ error: 'Không có quyền quản trị.' });
      return;
    }
    const db = getDb();
    const item = db.media.find((m) => m.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Không tìm thấy nội dung.' });
      return;
    }
    item.status = 'approved';
    saveDb(db);
    res.json({ item });
  });

  app.delete('/api/admin/media/:id', async (req: Request, res: Response) => {
    const { isAdmin } = await getAuthContext(req);
    if (!isAdmin) {
      res.status(403).json({ error: 'Không có quyền quản trị.' });
      return;
    }
    const db = getDb();
    const item = db.media.find((m) => m.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Không tìm thấy nội dung.' });
      return;
    }
    if (item.url.startsWith('/uploads/')) {
      const filePath = path.join(UPLOADS_DIR, path.basename(item.url));
      if (fs.existsSync(filePath)) {
        try {
          fs.unlinkSync(filePath);
        } catch {
          // ignore
        }
      }
    }
    db.media = db.media.filter((m) => m.id !== req.params.id);
    saveDb(db);
    res.json({ ok: true });
  });

  app.post('/api/admin/tools', async (req: Request, res: Response) => {
    const { isAdmin, user } = await getAuthContext(req);
    if (!isAdmin) {
      res.status(403).json({ error: 'Không có quyền quản trị.' });
      return;
    }

    const validation = validateAndNormalizeToolInput(req.body ?? {});
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }

    const data = validation.data;
    const db = getDb();
    const newTool: ToolItem = {
      id: `tool-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      name: data.name,
      provider: data.provider,
      url: data.url,
      domain: data.domain,
      logoUrl: data.logoUrl,
      category: data.category,
      featured: data.featured,
      freeTierStatus: data.freeTierStatus,
      badges: data.badges,
      description: data.description,
      freeTierNote: data.freeTierNote,
      warningNote: data.warningNote,
      pros: data.pros,
      cons: data.cons,
      features: Array.isArray(req.body?.features) ? req.body.features : undefined,
      visits: 0,
    };

    db.tools.unshift(newTool);
    saveDb(db);
    recordActivityLog({
      uid: user?.uid || user?.id || 'admin',
      username: user?.username || 'Admin',
      action: 'admin',
      detail: `Thêm công cụ AI: ${newTool.name} (${newTool.freeTierStatus})`,
      status: 'success',
    });
    res.status(201).json({ tool: newTool });
  });

  app.put('/api/admin/tools/:id', async (req: Request, res: Response) => {
    const { isAdmin, user } = await getAuthContext(req);
    if (!isAdmin) {
      res.status(403).json({ error: 'Không có quyền quản trị.' });
      return;
    }

    const db = getDb();
    const index = db.tools.findIndex((t) => t.id === req.params.id);
    if (index === -1) {
      res.status(404).json({ error: 'Không tìm thấy công cụ cần chỉnh sửa.' });
      return;
    }

    const existing = db.tools[index];
    const validation = validateAndNormalizeToolInput(req.body ?? {}, existing.badges);
    if (!validation.ok) {
      res.status(400).json({ error: validation.error });
      return;
    }

    const data = validation.data;
    const updatedTool: ToolItem = {
      ...existing,
      name: data.name,
      provider: data.provider,
      url: data.url,
      domain: data.domain,
      logoUrl: data.logoUrl,
      category: data.category,
      featured: data.featured,
      freeTierStatus: data.freeTierStatus,
      badges: data.badges,
      description: data.description,
      freeTierNote: data.freeTierNote,
      warningNote: data.warningNote,
      pros: data.pros,
      cons: data.cons,
    };

    db.tools[index] = updatedTool;
    saveDb(db);
    recordActivityLog({
      uid: user?.uid || user?.id || 'admin',
      username: user?.username || 'Admin',
      action: 'admin',
      detail: `Cập nhật công cụ AI: ${updatedTool.name} (${updatedTool.freeTierStatus})`,
      status: 'success',
    });
    res.json({ tool: updatedTool });
  });

  app.delete('/api/admin/tools/:id', async (req: Request, res: Response) => {
    const { isAdmin, user } = await getAuthContext(req);
    if (!isAdmin) {
      res.status(403).json({ error: 'Không có quyền quản trị.' });
      return;
    }
    const db = getDb();
    const existing = db.tools.find((t) => t.id === req.params.id);
    if (!existing) {
      res.status(404).json({ error: 'Không tìm thấy công cụ để xóa.' });
      return;
    }
    db.tools = db.tools.filter((t) => t.id !== req.params.id);
    saveDb(db);
    recordActivityLog({
      uid: user?.uid || user?.id || 'admin',
      username: user?.username || 'Admin',
      action: 'admin',
      detail: `Xóa công cụ AI: ${existing.name}`,
      status: 'success',
    });
    res.json({ ok: true });
  });

  app.post('/api/admin/models', async (req: Request, res: Response) => {
    const { isAdmin } = await getAuthContext(req);
    if (!isAdmin) {
      res.status(403).json({ error: 'Không có quyền quản trị.' });
      return;
    }
    const body = req.body ?? {};
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const url = typeof body.url === 'string' ? body.url.trim() : '';
    if (!name || !url) {
      res.status(400).json({ error: 'Tên mô hình và URL là bắt buộc.' });
      return;
    }
    const db = getDb();
    const model: AIModelItem = {
      id: `model-${Date.now()}`,
      name,
      provider: typeof body.provider === 'string' ? body.provider.trim() : 'Chưa rõ',
      category: body.category || 'Ngôn ngữ & trò chuyện',
      featured: Boolean(body.featured),
      description: typeof body.description === 'string' ? body.description.trim() : '',
      freeInfo: typeof body.freeInfo === 'string' ? body.freeInfo.trim() : 'Miễn phí có giới hạn',
      features: Array.isArray(body.features) ? body.features : ['Miễn phí'],
      accessLabel: typeof body.accessLabel === 'string' ? body.accessLabel.trim() : 'Dùng trực tuyến',
      url,
    };
    db.models.unshift(model);
    saveDb(db);
    res.status(201).json({ model });
  });

  app.delete('/api/admin/models/:id', async (req: Request, res: Response) => {
    const { isAdmin } = await getAuthContext(req);
    if (!isAdmin) {
      res.status(403).json({ error: 'Không có quyền quản trị.' });
      return;
    }
    const db = getDb();
    db.models = db.models.filter((m) => m.id !== req.params.id);
    saveDb(db);
    res.json({ ok: true });
  });

  app.post('/api/admin/suggestions/:id/review', async (req: Request, res: Response) => {
    const { isAdmin } = await getAuthContext(req);
    if (!isAdmin) {
      res.status(403).json({ error: 'Không có quyền quản trị.' });
      return;
    }
    const db = getDb();
    const sug = db.suggestions.find((s) => s.id === req.params.id);
    if (sug) {
      sug.status = 'reviewed';
      saveDb(db);
    }
    res.json({ ok: true });
  });

  // -------- VITE / STATIC SPA FALLBACK --------
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`AiNawyin server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
