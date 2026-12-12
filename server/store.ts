import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { INITIAL_MODELS, INITIAL_TOOLS } from '../src/shared/catalogData.ts';
import {
  APP_VERSION,
  DAILY_CHAT_LIMIT,
  DAILY_IMAGE_LIMIT,
  DAILY_VIDEO_LIMIT,
  computeDailyQuota,
  getTodayDateKey,
} from '../src/shared/logic.ts';
import type {
  AIModelItem,
  ActivityLogItem,
  ChatQuotaInfo,
  GalleryComment,
  GalleryMediaItem,
  GeneratedVideoItem,
  SystemNoticeConfig,
  ToolItem,
  ToolSuggestion,
  UserPublic,
} from '../src/shared/types.ts';

export interface StoredUser {
  id: string;
  uid?: string;
  username: string;
  email: string;
  passwordHash: string;
  salt: string;
  role?: 'user' | 'admin';
  disabled?: boolean;
  emailVerified?: boolean;
  authProvider?: 'firebase' | 'legacy';
  createdAt: string;
  likedToolIds: string[];
  usageByDate: Record<string, number>;
  imageUsageByDate?: Record<string, number>;
  videoUsageByDate?: Record<string, number>;
  totalImages?: number;
  totalVideos?: number;
}

export interface SessionRecord {
  token: string;
  userId?: string;
  isAdmin: boolean;
  createdAt: string;
}

export interface AppDatabase {
  users: StoredUser[];
  sessions: SessionRecord[];
  tools: ToolItem[];
  models: AIModelItem[];
  media: GalleryMediaItem[];
  suggestions: ToolSuggestion[];
  videos: GeneratedVideoItem[];
  notices: SystemNoticeConfig;
  activityLogs: ActivityLogItem[];
}

let DATA_DIR = path.resolve(process.cwd(), 'data');
export let UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
let DB_FILE = path.join(DATA_DIR, 'store.json');

function defaultNotices(): SystemNoticeConfig {
  return {
    id: 'notices',
    version: APP_VERSION,
    headline: 'AINAWYIN 2.0 đã chính thức hoạt động!',
    announcement:
      'Bổ sung Firebase Auth & Firestore đồng bộ lịch sử chat, Tạo ảnh AI đính kèm đa tệp, mục Tạo video AI (5 giây / 480p / 5 lượt/ngày) và giao diện thông báo hiện đại.',
    maintenanceMode: false,
    maintenanceMessage: '',
    updatedAt: new Date().toISOString(),
  };
}

function ensureDirs() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    }
    fs.accessSync(DATA_DIR, fs.constants.W_OK);
  } catch {
    DATA_DIR = path.join(os.tmpdir(), 'ainawyin-data');
    UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
    DB_FILE = path.join(DATA_DIR, 'store.json');
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(UPLOADS_DIR)) {
      fs.mkdirSync(UPLOADS_DIR, { recursive: true });
    }
  }
}

function createInitialDb(): AppDatabase {
  return {
    users: [],
    sessions: [],
    tools: INITIAL_TOOLS.map((t) => ({ ...t })),
    models: INITIAL_MODELS.map((m) => ({ ...m })),
    media: [],
    suggestions: [],
    videos: [],
    notices: defaultNotices(),
    activityLogs: [],
  };
}

let dbCache: AppDatabase | null = null;

export function getDb(): AppDatabase {
  if (dbCache) return dbCache;
  ensureDirs();
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<AppDatabase>;
      dbCache = {
        users: Array.isArray(parsed.users) ? parsed.users : [],
        sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
        tools:
          Array.isArray(parsed.tools) && parsed.tools.length > 0
            ? parsed.tools
            : INITIAL_TOOLS.map((t) => ({ ...t })),
        models:
          Array.isArray(parsed.models) && parsed.models.length > 0
            ? parsed.models
            : INITIAL_MODELS.map((m) => ({ ...m })),
        media: Array.isArray(parsed.media) ? parsed.media : [],
        suggestions: Array.isArray(parsed.suggestions) ? parsed.suggestions : [],
        videos: Array.isArray(parsed.videos) ? parsed.videos : [],
        notices: parsed.notices ? parsed.notices : defaultNotices(),
        activityLogs: Array.isArray(parsed.activityLogs) ? parsed.activityLogs : [],
      };
      return dbCache;
    } catch {
      dbCache = createInitialDb();
      saveDb(dbCache);
      return dbCache;
    }
  }
  dbCache = createInitialDb();
  saveDb(dbCache);
  return dbCache;
}

export function saveDb(db: AppDatabase = getDb()): void {
  ensureDirs();
  dbCache = db;
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

export function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return { hash, salt: actualSalt };
}

export function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  if (!salt || !expectedHash) return false;
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function toPublicUser(user: StoredUser): UserPublic {
  return {
    id: user.id,
    uid: user.uid,
    username: user.username,
    email: user.email,
    role: user.role || 'user',
    disabled: Boolean(user.disabled),
    emailVerified: Boolean(user.emailVerified),
    authProvider: user.authProvider || (user.uid ? 'firebase' : 'legacy'),
    createdAt: user.createdAt,
  };
}

export function upsertFirebaseUserInStore(params: {
  uid: string;
  email: string;
  username?: string;
  emailVerified?: boolean;
  isAdmin?: boolean;
}): StoredUser {
  const db = getDb();
  const cleanEmail = params.email.trim().toLowerCase();
  let user =
    db.users.find((u) => u.uid === params.uid) ||
    (cleanEmail ? db.users.find((u) => u.email.toLowerCase() === cleanEmail) : undefined);

  const fallbackName =
    params.username?.trim() ||
    (cleanEmail ? cleanEmail.split('@')[0] : '') ||
    `user_${params.uid.slice(0, 6)}`;

  if (!user) {
    user = {
      id: params.uid,
      uid: params.uid,
      username: fallbackName,
      email: cleanEmail,
      passwordHash: '',
      salt: '',
      role: params.isAdmin ? 'admin' : 'user',
      disabled: false,
      emailVerified: Boolean(params.emailVerified),
      authProvider: 'firebase',
      createdAt: new Date().toISOString(),
      likedToolIds: [],
      usageByDate: {},
      imageUsageByDate: {},
      videoUsageByDate: {},
      totalImages: 0,
      totalVideos: 0,
    };
    db.users.push(user);
    saveDb(db);
    return user;
  }

  let changed = false;
  if (!user.uid) {
    user.uid = params.uid;
    changed = true;
  }
  if (params.username && params.username.trim().length >= 2 && user.username !== params.username.trim()) {
    user.username = params.username.trim();
    changed = true;
  }
  if (cleanEmail && !user.email) {
    user.email = cleanEmail;
    changed = true;
  }
  if (params.emailVerified && !user.emailVerified) {
    user.emailVerified = true;
    changed = true;
  }
  if (params.isAdmin && user.role !== 'admin') {
    user.role = 'admin';
    changed = true;
  }
  if (user.authProvider !== 'firebase') {
    user.authProvider = 'firebase';
    changed = true;
  }
  if (changed) saveDb(db);
  return user;
}

export function getUserQuota(user: StoredUser): ChatQuotaInfo {
  const today = getTodayDateKey();
  return computeDailyQuota(user.usageByDate, today, DAILY_CHAT_LIMIT);
}

export function incrementUserQuota(user: StoredUser): ChatQuotaInfo {
  const today = getTodayDateKey();
  if (!user.usageByDate) user.usageByDate = {};
  user.usageByDate[today] = (user.usageByDate[today] ?? 0) + 1;
  saveDb();
  return computeDailyQuota(user.usageByDate, today, DAILY_CHAT_LIMIT);
}

export function getUserImageQuota(user: StoredUser): ChatQuotaInfo {
  const today = getTodayDateKey();
  return computeDailyQuota(user.imageUsageByDate, today, DAILY_IMAGE_LIMIT);
}

export function incrementUserImageQuota(user: StoredUser): ChatQuotaInfo {
  const today = getTodayDateKey();
  if (!user.imageUsageByDate) user.imageUsageByDate = {};
  user.imageUsageByDate[today] = (user.imageUsageByDate[today] ?? 0) + 1;
  user.totalImages = (user.totalImages ?? 0) + 1;
  saveDb();
  return computeDailyQuota(user.imageUsageByDate, today, DAILY_IMAGE_LIMIT);
}

export function getUserVideoQuota(user: StoredUser): ChatQuotaInfo {
  const today = getTodayDateKey();
  return computeDailyQuota(user.videoUsageByDate, today, DAILY_VIDEO_LIMIT);
}

export function incrementUserVideoQuota(user: StoredUser): ChatQuotaInfo {
  const today = getTodayDateKey();
  if (!user.videoUsageByDate) user.videoUsageByDate = {};
  user.videoUsageByDate[today] = Math.min(DAILY_VIDEO_LIMIT, (user.videoUsageByDate[today] ?? 0) + 1);
  user.totalVideos = (user.totalVideos ?? 0) + 1;
  saveDb();
  return computeDailyQuota(user.videoUsageByDate, today, DAILY_VIDEO_LIMIT);
}

export function recordActivityLog(entry: Omit<ActivityLogItem, 'id' | 'createdAt'>): void {
  const db = getDb();
  const item: ActivityLogItem = {
    id: `log-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    ...entry,
    createdAt: new Date().toISOString(),
  };
  db.activityLogs.unshift(item);
  if (db.activityLogs.length > 300) {
    db.activityLogs = db.activityLogs.slice(0, 300);
  }
  saveDb(db);
}

export function createSession(opts: { userId?: string; isAdmin: boolean }): SessionRecord {
  const db = getDb();
  const token = crypto.randomBytes(32).toString('hex');
  const session: SessionRecord = {
    token,
    userId: opts.userId,
    isAdmin: opts.isAdmin,
    createdAt: new Date().toISOString(),
  };
  db.sessions.push(session);
  if (db.sessions.length > 500) {
    db.sessions = db.sessions.slice(-500);
  }
  saveDb(db);
  return session;
}

export function findSession(token: string | undefined): SessionRecord | null {
  if (!token) return null;
  const db = getDb();
  return db.sessions.find((s) => s.token === token) ?? null;
}

export function removeSession(token: string): void {
  const db = getDb();
  db.sessions = db.sessions.filter((s) => s.token !== token);
  saveDb(db);
}

export function addMediaComment(
  itemId: string,
  author: string,
  text: string
): GalleryComment | null {
  const db = getDb();
  const item = db.media.find((m) => m.id === itemId);
  if (!item) return null;
  const comment: GalleryComment = {
    id: `cmt-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    itemId,
    author,
    text,
    createdAt: new Date().toISOString(),
  };
  item.comments.push(comment);
  saveDb(db);
  return comment;
}
