import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import multer from 'multer';
import {
  AiModelError,
  generateAiImage,
  generateChatReply,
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
  hashPassword,
  incrementUserImageQuota,
  incrementUserQuota,
  removeSession,
  saveDb,
  toPublicUser,
  verifyPassword,
} from './server/store.ts';
import type {
  AIModelItem,
  ChatModelId,
  GalleryMediaItem,
  ImageModelId,
  ToolItem,
  ToolSuggestion,
} from './src/shared/types.ts';
import {
  CHAT_MODEL_OPTIONS,
  DAILY_CHAT_LIMIT,
  DAILY_IMAGE_LIMIT,
  IMAGE_MODEL_OPTIONS,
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

function getAuthContext(req: Request) {
  const userToken = extractToken(req, 'authorization');
  const adminToken = extractToken(req, 'x-admin-token');
  const userSession = findSession(userToken);
  const adminSession = findSession(adminToken);

  const db = getDb();
  const user =
    userSession?.userId ? db.users.find((u) => u.id === userSession.userId) ?? null : null;
  const isAdmin = Boolean(adminSession?.isAdmin || userSession?.isAdmin);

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
    getDb(); // ensures UPLOADS_DIR exists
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

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '25mb' }));
  app.use(express.urlencoded({ extended: true, limit: '25mb' }));

  // Serve uploaded images and videos
  getDb();
  app.use('/uploads', express.static(UPLOADS_DIR));

  // Favicon proxy with clean SVG fallback so broken upstream icons never cause 404 console errors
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

  // -------- AUTH ENDPOINTS --------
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
    const newUser = {
      id: `usr-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      username: cleanUser,
      email: cleanEmail,
      passwordHash: hash,
      salt,
      createdAt: new Date().toISOString(),
      likedToolIds: [],
      usageByDate: {},
    };
    db.users.push(newUser);
    saveDb(db);

    const session = createSession({ userId: newUser.id, isAdmin: false });
    res.status(201).json({
      token: session.token,
      user: toPublicUser(newUser),
      quota: getUserQuota(newUser),
      imageQuota: getUserImageQuota(newUser),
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

    const session = createSession({ userId: user.id, isAdmin: false });
    res.json({
      token: session.token,
      user: toPublicUser(user),
      quota: getUserQuota(user),
      imageQuota: getUserImageQuota(user),
      likedToolIds: user.likedToolIds,
    });
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    const token = extractToken(req, 'authorization');
    if (token) removeSession(token);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', (req: Request, res: Response) => {
    const { user, isAdmin } = getAuthContext(req);
    res.json({
      user: user ? toPublicUser(user) : null,
      quota: user ? getUserQuota(user) : { limit: DAILY_CHAT_LIMIT, used: 0, remaining: 0, date: '' },
      imageQuota: user
        ? getUserImageQuota(user)
        : { limit: DAILY_IMAGE_LIMIT, used: 0, remaining: 0, date: '' },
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

  app.post('/api/tools/:id/like', (req: Request, res: Response) => {
    const { user } = getAuthContext(req);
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
    // Anonymous toggle simply tracks count if client passes desired state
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

  // -------- CHAT AI & IMAGE GENERATION (20/DAY PER USER) --------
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
    const { user } = getAuthContext(req);
    if (!user) {
      res.status(401).json({
        error: 'Bạn cần đăng nhập tài khoản AiNawyin để sử dụng Chat AI.',
        requireAuth: true,
      });
      return;
    }

    const quota = getUserQuota(user);
    if (quota.remaining <= 0) {
      res.status(429).json({
        error: 'Bạn đã dùng hết 30/30 lượt Trò chuyện AI hôm nay. Vui lòng quay lại vào ngày mai.',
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

  app.post('/api/chat/image', async (req: Request, res: Response) => {
    const { user } = getAuthContext(req);
    if (!user) {
      res.status(401).json({
        error: 'Bạn cần đăng nhập tài khoản AiNawyin để tạo ảnh AI.',
        requireAuth: true,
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
    const cleanPrompt = typeof prompt === 'string' ? prompt.trim() : '';
    if (!cleanPrompt) {
      res.status(400).json({ error: 'Vui lòng nhập mô tả hình ảnh cần tạo.' });
      return;
    }

    const validImageModels = new Set<ImageModelId>(IMAGE_MODEL_OPTIONS.map((m) => m.id));
    const requestedImageModel: ImageModelId =
      typeof model === 'string' && validImageModels.has(model as ImageModelId)
        ? (model as ImageModelId)
        : 'auto';

    try {
      const result = await generateAiImage(cleanPrompt, { model: requestedImageModel });
      const updatedImageQuota = incrementUserImageQuota(user);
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

  app.get('/api/gallery/mine', (req: Request, res: Response) => {
    const { user } = getAuthContext(req);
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

  app.post('/api/gallery/upload', upload.single('file'), (req: Request, res: Response) => {
    const { user, isAdmin } = getAuthContext(req);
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

  app.post('/api/gallery/:id/comments', (req: Request, res: Response) => {
    const { user, isAdmin } = getAuthContext(req);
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

  // -------- ADMIN ENDPOINTS --------
  app.get('/api/admin/overview', (req: Request, res: Response) => {
    const { isAdmin } = getAuthContext(req);
    if (!isAdmin) {
      res.status(403).json({ error: 'Cần xác thực mã quản trị viên.' });
      return;
    }
    const db = getDb();
    res.json({
      pendingMedia: db.media.filter((m) => m.status === 'pending'),
      approvedMedia: db.media.filter((m) => m.status === 'approved'),
      suggestions: db.suggestions,
      tools: db.tools,
      models: db.models,
      usersCount: db.users.length,
    });
  });

  app.post('/api/admin/media/:id/approve', (req: Request, res: Response) => {
    const { isAdmin } = getAuthContext(req);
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

  app.delete('/api/admin/media/:id', (req: Request, res: Response) => {
    const { isAdmin } = getAuthContext(req);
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

  app.post('/api/admin/tools', (req: Request, res: Response) => {
    const { isAdmin } = getAuthContext(req);
    if (!isAdmin) {
      res.status(403).json({ error: 'Không có quyền quản trị.' });
      return;
    }
    const body = req.body ?? {};
    const name = typeof body.name === 'string' ? body.name.trim() : '';
    const url = typeof body.url === 'string' ? body.url.trim() : '';
    const provider = typeof body.provider === 'string' ? body.provider.trim() : 'Chưa rõ';
    const category = body.category || 'ai-tao-video';
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    const freeTierNote =
      typeof body.freeTierNote === 'string' ? body.freeTierNote.trim() : 'Gói miễn phí: Có hạn mức';

    if (!name || !url) {
      res.status(400).json({ error: 'Tên công cụ và URL là bắt buộc.' });
      return;
    }

    let domain = '';
    try {
      domain = new URL(url).hostname.replace(/^www\./, '');
    } catch {
      domain = url;
    }

    const db = getDb();
    const newTool: ToolItem = {
      id: `tool-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      name,
      provider,
      url,
      domain,
      category,
      featured: Boolean(body.featured),
      badges: Array.isArray(body.badges) && body.badges.length ? body.badges : ['Miễn phí có giới hạn'],
      description,
      freeTierNote,
      warningNote: typeof body.warningNote === 'string' ? body.warningNote.trim() || undefined : undefined,
      pros: Array.isArray(body.pros) ? body.pros : undefined,
      cons: Array.isArray(body.cons) ? body.cons : undefined,
      features: Array.isArray(body.features) ? body.features : undefined,
      visits: 0,
    };
    db.tools.unshift(newTool);
    saveDb(db);
    res.status(201).json({ tool: newTool });
  });

  app.delete('/api/admin/tools/:id', (req: Request, res: Response) => {
    const { isAdmin } = getAuthContext(req);
    if (!isAdmin) {
      res.status(403).json({ error: 'Không có quyền quản trị.' });
      return;
    }
    const db = getDb();
    db.tools = db.tools.filter((t) => t.id !== req.params.id);
    saveDb(db);
    res.json({ ok: true });
  });

  app.post('/api/admin/models', (req: Request, res: Response) => {
    const { isAdmin } = getAuthContext(req);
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

  app.delete('/api/admin/models/:id', (req: Request, res: Response) => {
    const { isAdmin } = getAuthContext(req);
    if (!isAdmin) {
      res.status(403).json({ error: 'Không có quyền quản trị.' });
      return;
    }
    const db = getDb();
    db.models = db.models.filter((m) => m.id !== req.params.id);
    saveDb(db);
    res.json({ ok: true });
  });

  app.post('/api/admin/suggestions/:id/review', (req: Request, res: Response) => {
    const { isAdmin } = getAuthContext(req);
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
