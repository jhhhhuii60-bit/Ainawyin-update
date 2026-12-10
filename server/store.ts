import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { INITIAL_MODELS, INITIAL_TOOLS } from '../src/shared/catalogData.ts';
import {
  DAILY_CHAT_LIMIT,
  DAILY_IMAGE_LIMIT,
  computeDailyQuota,
  getTodayDateKey,
} from '../src/shared/logic.ts';
import type {
  AIModelItem,
  ChatQuotaInfo,
  GalleryComment,
  GalleryMediaItem,
  ToolItem,
  ToolSuggestion,
  UserPublic,
} from '../src/shared/types.ts';

export interface StoredUser {
  id: string;
  username: string;
  email: string;
  passwordHash: string;
  salt: string;
  createdAt: string;
  likedToolIds: string[];
  usageByDate: Record<string, number>;
  imageUsageByDate?: Record<string, number>;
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
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'store.json');

function ensureDirs() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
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
  const { hash } = hashPassword(password, salt);
  const a = Buffer.from(hash, 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export function toPublicUser(user: StoredUser): UserPublic {
  return {
    id: user.id,
    username: user.username,
    email: user.email,
    createdAt: user.createdAt,
  };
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
  saveDb();
  return computeDailyQuota(user.imageUsageByDate, today, DAILY_IMAGE_LIMIT);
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
  // Keep session store bounded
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
