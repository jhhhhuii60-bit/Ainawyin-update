import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHAT_MODEL_OPTIONS,
  DAILY_CHAT_LIMIT,
  DAILY_IMAGE_LIMIT,
  IMAGE_MODEL_OPTIONS,
  classifyAttachmentKind,
  computeDailyQuota,
  countToolsByCategory,
  detectImageIntent,
  filterAndSortTools,
  formatFileSize,
  getTodayDateKey,
  isTextLikeFile,
} from './logic';
import type { ToolItem } from './types';

test('getTodayDateKey formats Vietnam UTC+7 date correctly', () => {
  // 2026-12-09T18:00:00Z is 2026-12-10T01:00:00+07:00
  const d = new Date('2026-12-09T18:00:00.000Z');
  assert.equal(getTodayDateKey(d), '2026-12-10');
});

test('computeDailyQuota tracks 30/day chat limit and 15/day image limit independently', () => {
  const chatUsage = { '2026-12-09': 30 };
  const chatExhausted = computeDailyQuota(chatUsage, '2026-12-09', DAILY_CHAT_LIMIT);
  assert.equal(chatExhausted.remaining, 0);
  assert.equal(chatExhausted.used, 30);
  assert.equal(chatExhausted.limit, 30);

  const imageUsage = { '2026-12-09': 11 };
  const imageActive = computeDailyQuota(imageUsage, '2026-12-09', DAILY_IMAGE_LIMIT);
  assert.equal(imageActive.remaining, 4);
  assert.equal(imageActive.used, 11);
  assert.equal(imageActive.limit, 15);

  const nextDay = computeDailyQuota(chatUsage, '2026-12-10', DAILY_CHAT_LIMIT);
  assert.equal(nextDay.remaining, 30);
  assert.equal(nextDay.used, 0);
});

test('detectImageIntent redirects genuine image creation prompts without hijacking meta or code questions', () => {
  const r1 = detectImageIntent('tạo ảnh chú mèo phi hành gia');
  assert.equal(r1.isImageRequest, true);
  assert.equal(r1.extractedPrompt, 'chú mèo phi hành gia');

  const r2 = detectImageIntent('Hãy vẽ cho tôi một cô gái anime dưới mưa');
  assert.equal(r2.isImageRequest, true);
  assert.equal(r2.extractedPrompt, 'cô gái anime dưới mưa');

  const r3 = detectImageIntent('generate an image of neon city');
  assert.equal(r3.isImageRequest, true);
  assert.equal(r3.extractedPrompt, 'neon city');

  assert.equal(detectImageIntent('Viết prompt tạo video điện ảnh').isImageRequest, false);
  assert.equal(detectImageIntent('Viết prompt tạo ảnh phong cách anime').isImageRequest, false);
  assert.equal(detectImageIntent('Gợi ý công cụ AI tạo ảnh miễn phí').isImageRequest, false);
  assert.equal(detectImageIntent('Tạo code HTML cho trang web').isImageRequest, false);
  assert.equal(detectImageIntent('Phân tích bức ảnh này giúp tôi').isImageRequest, false);
  assert.ok(IMAGE_MODEL_OPTIONS.some((m) => m.id.startsWith('openrouter:')));
});

test('filterAndSortTools filters by badge, search, liked set, and sorts alphabetically', () => {
  const sampleTools: ToolItem[] = [
    {
      id: '1',
      name: 'Zeta Video',
      provider: 'Zeta',
      url: 'https://zeta.ai',
      domain: 'zeta.ai',
      category: 'ai-tao-video',
      featured: false,
      badges: ['Miễn phí hoàn toàn', 'Không cần đăng ký'],
      description: 'Tạo video nhanh',
      freeTierNote: 'Không giới hạn',
      visits: 2,
    },
    {
      id: '2',
      name: 'Alpha Code',
      provider: 'Alpha',
      url: 'https://alpha.dev',
      domain: 'alpha.dev',
      category: 'ai-tao-code',
      featured: true,
      badges: ['Mã nguồn mở'],
      description: 'Viết code React',
      freeTierNote: 'Miễn phí',
      visits: 10,
    },
  ];

  const freeOnly = filterAndSortTools(sampleTools, {
    search: '',
    filter: 'free',
    sort: 'recommended',
    likedIds: new Set(),
  });
  assert.equal(freeOnly.length, 1);
  assert.equal(freeOnly[0].id, '1');

  const likedOnly = filterAndSortTools(sampleTools, {
    search: '',
    filter: 'liked',
    sort: 'recommended',
    likedIds: new Set(['2']),
  });
  assert.equal(likedOnly.length, 1);
  assert.equal(likedOnly[0].id, '2');

  const alphaSorted = filterAndSortTools(sampleTools, {
    search: '',
    filter: 'all',
    sort: 'alpha',
    likedIds: new Set(),
  });
  assert.equal(alphaSorted[0].name, 'Alpha Code');

  const counts = countToolsByCategory(sampleTools);
  assert.equal(counts['ai-tao-video'], 1);
  assert.equal(counts['ai-tao-code'], 1);
});

test('attachment helpers classify images, videos, text files, and sizes correctly', () => {
  assert.equal(classifyAttachmentKind('image/png', 'photo.png'), 'image');
  assert.equal(classifyAttachmentKind('video/mp4', 'clip.mp4'), 'video');
  assert.equal(classifyAttachmentKind('application/pdf', 'doc.pdf'), 'file');
  assert.equal(classifyAttachmentKind('', 'script.tsx'), 'file');

  assert.equal(isTextLikeFile('application/json', 'data.json'), true);
  assert.equal(isTextLikeFile('application/octet-stream', 'app.py'), true);
  assert.equal(isTextLikeFile('application/pdf', 'guide.pdf'), false);

  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(2048), '2.0 KB');
  assert.equal(formatFileSize(2 * 1024 * 1024), '2.0 MB');
  assert.ok(CHAT_MODEL_OPTIONS.some((m) => m.id.startsWith('groq:')));
  assert.ok(CHAT_MODEL_OPTIONS.some((m) => m.id.startsWith('openrouter:')));
});
