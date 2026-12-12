import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APP_VERSION,
  CHAT_MODEL_OPTIONS,
  DAILY_CHAT_LIMIT,
  DAILY_IMAGE_LIMIT,
  DAILY_VIDEO_LIMIT,
  FREE_TIER_OPTIONS,
  IMAGE_MODEL_OPTIONS,
  VIDEO_FIXED_DURATION_SECONDS,
  VIDEO_FIXED_RESOLUTION,
  VIDEO_MODEL_OPTIONS,
  VIDEO_QUOTA_EXHAUSTED_MESSAGE,
  buildConversationTitle,
  classifyAttachmentKind,
  computeDailyQuota,
  countToolsByCategory,
  detectImageIntent,
  filterAndSortTools,
  formatFileSize,
  getTimeUntilNextResetUtc7,
  getTodayDateKey,
  getToolFreeTierStatus,
  isTextLikeFile,
  normalizeVideoAspectRatio,
  resolveImageGenerationPrompt,
  sanitizeProsConsList,
  syncToolBadges,
  validateAndNormalizeToolInput,
} from './logic';
import type { ToolItem } from './types';

test('getTodayDateKey formats Vietnam UTC+7 date correctly', () => {
  // 2026-12-09T18:00:00Z is 2026-12-10T01:00:00+07:00
  const d = new Date('2026-12-09T18:00:00.000Z');
  assert.equal(getTodayDateKey(d), '2026-12-10');
});

test('computeDailyQuota tracks 25/day chat limit and 10/day image limit independently', () => {
  assert.equal(DAILY_CHAT_LIMIT, 25);
  assert.equal(DAILY_IMAGE_LIMIT, 10);

  const chatUsage = { '2026-12-09': 25 };
  const chatExhausted = computeDailyQuota(chatUsage, '2026-12-09', DAILY_CHAT_LIMIT);
  assert.equal(chatExhausted.remaining, 0);
  assert.equal(chatExhausted.used, 25);
  assert.equal(chatExhausted.limit, 25);

  const imageUsage = { '2026-12-09': 7 };
  const imageActive = computeDailyQuota(imageUsage, '2026-12-09', DAILY_IMAGE_LIMIT);
  assert.equal(imageActive.remaining, 3);
  assert.equal(imageActive.used, 7);
  assert.equal(imageActive.limit, 10);

  const imageExhausted = computeDailyQuota({ '2026-12-09': 10 }, '2026-12-09', DAILY_IMAGE_LIMIT);
  assert.equal(imageExhausted.remaining, 0);
  assert.equal(imageExhausted.used, 10);
  assert.equal(imageExhausted.limit, 10);

  const nextDay = computeDailyQuota(chatUsage, '2026-12-10', DAILY_CHAT_LIMIT);
  assert.equal(nextDay.remaining, 25);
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
  assert.ok(IMAGE_MODEL_OPTIONS.some((m) => m.id.startsWith('hf:')));

  assert.equal(resolveImageGenerationPrompt('  Mèo phi hành gia  ', ['ref.png']), 'Mèo phi hành gia');
  assert.equal(
    resolveImageGenerationPrompt('   ', ['style.png', 'clip.mp4']),
    'Tạo hình ảnh lấy cảm hứng từ nội dung tệp đính kèm: style.png, clip.mp4'
  );
  assert.equal(resolveImageGenerationPrompt('', []), '');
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

test('AINAWYIN 2.0 video limits, UTC+7 countdown, and conversation helpers', () => {
  assert.equal(APP_VERSION, '2.0');
  assert.equal(VIDEO_FIXED_DURATION_SECONDS, 5);
  assert.equal(VIDEO_FIXED_RESOLUTION, '480p');
  assert.equal(DAILY_VIDEO_LIMIT, 5);
  assert.equal(
    VIDEO_QUOTA_EXHAUSTED_MESSAGE,
    'Bạn đã sử dụng hết 5 lượt tạo video hôm nay. Vui lòng quay lại vào ngày mai.'
  );
  assert.ok(VIDEO_MODEL_OPTIONS.length >= 4);

  const videoQuota = computeDailyQuota({ '2026-12-10': 5 }, '2026-12-10', DAILY_VIDEO_LIMIT);
  assert.equal(videoQuota.remaining, 0);
  assert.equal(videoQuota.limit, 5);

  assert.equal(normalizeVideoAspectRatio('9:16'), '9:16');
  assert.equal(normalizeVideoAspectRatio('1:1'), '1:1');
  assert.equal(normalizeVideoAspectRatio('4:3'), '16:9');

  // 2026-12-10T15:30:00Z = 22:30 UTC+7 -> 1 hour 30 minutes until 00:00 UTC+7
  const reset = getTimeUntilNextResetUtc7(new Date('2026-12-10T15:30:00.000Z'));
  assert.equal(reset.hours, 1);
  assert.equal(reset.minutes, 30);

  assert.equal(buildConversationTitle('  '), 'Cuộc trò chuyện mới');
  assert.equal(buildConversationTitle('Giải thích React Server Components'), 'Giải thích React Server Components');
});

test('AINAWYIN 2.0 tool management validation, 3 free-tier statuses, and pros/cons sanitization', () => {
  assert.equal(FREE_TIER_OPTIONS.length, 3);
  assert.deepEqual(
    FREE_TIER_OPTIONS.map((o) => o.value),
    ['Miễn phí hoàn toàn', 'Mã nguồn mở', 'Miễn phí có giới hạn']
  );

  // Never auto-assign free-tier status when omitted
  const missingStatus = validateAndNormalizeToolInput({
    name: 'Test Tool',
    url: 'https://example.com',
    category: 'ai-tao-video',
  });
  assert.equal(missingStatus.ok, false);

  const invalidStatus = validateAndNormalizeToolInput({
    name: 'Test Tool',
    url: 'https://example.com',
    freeTierStatus: 'Gói linh tinh',
  });
  assert.equal(invalidStatus.ok, false);

  const valid = validateAndNormalizeToolInput(
    {
      name: '  ComfyUI Studio  ',
      provider: '  Comfy Org ',
      url: 'https://www.comfy.org/app',
      logoUrl: 'https://www.comfy.org/logo.png',
      category: 'ai-tao-hinh-anh',
      description: 'Tạo ảnh theo workflow node',
      freeTierStatus: 'Mã nguồn mở',
      pros: ['  Tùy biến cao ', '', 'Tùy biến cao', 'Chạy cục bộ miễn phí'],
      cons: [' Cần GPU mạnh ', '  '],
      featured: true,
    },
    ['Không cần đăng ký']
  );
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.data.name, 'ComfyUI Studio');
    assert.equal(valid.data.domain, 'comfy.org');
    assert.equal(valid.data.logoUrl, 'https://www.comfy.org/logo.png');
    assert.equal(valid.data.freeTierStatus, 'Mã nguồn mở');
    assert.deepEqual(valid.data.badges, ['Mã nguồn mở', 'Không cần đăng ký']);
    assert.deepEqual(valid.data.pros, ['Tùy biến cao', 'Chạy cục bộ miễn phí']);
    assert.deepEqual(valid.data.cons, ['Cần GPU mạnh']);
    assert.equal(valid.data.featured, true);
  }

  assert.equal(
    getToolFreeTierStatus({ badges: ['Miễn phí có giới hạn', 'Không cần đăng ký'] }),
    'Miễn phí có giới hạn'
  );
  assert.equal(
    getToolFreeTierStatus({ freeTierStatus: 'Miễn phí hoàn toàn', badges: ['Miễn phí có giới hạn'] }),
    'Miễn phí hoàn toàn'
  );
  assert.equal(getToolFreeTierStatus({ badges: ['Không cần đăng ký'] }), null);

  assert.deepEqual(syncToolBadges('Miễn phí hoàn toàn', ['Mã nguồn mở', 'Không cần đăng ký']), [
    'Miễn phí hoàn toàn',
    'Không cần đăng ký',
  ]);
  assert.deepEqual(sanitizeProsConsList(['  A  ', 'a', 'B']), ['A', 'B']);
});

test('Pollinations AI and Experiential Labs models are registered across chat, image, and video catalogs', () => {
  const pollChat = CHAT_MODEL_OPTIONS.filter((m) => m.id.startsWith('pollinations:'));
  const xplChat = CHAT_MODEL_OPTIONS.filter((m) => m.id.startsWith('xpl:'));
  assert.ok(pollChat.length >= 40, `Expected >=40 Pollinations chat models, got ${pollChat.length}`);
  assert.ok(xplChat.length >= 250, `Expected >=250 Experiential Labs chat models, got ${xplChat.length}`);
  assert.ok(pollChat.some((m) => m.id === 'pollinations:openai/gpt-5.4-nano'));
  assert.ok(xplChat.some((m) => m.id === 'xpl:aion-2.0'));

  const pollImg = IMAGE_MODEL_OPTIONS.filter((m) => m.id.startsWith('pollinations:'));
  const xplImg = IMAGE_MODEL_OPTIONS.filter((m) => m.id.startsWith('xpl:'));
  assert.equal(pollImg.length, 16);
  assert.equal(xplImg.length, 16);
  assert.ok(pollImg.some((m) => m.id === 'pollinations:black-forest-labs/flux.1-schnell'));
  assert.ok(xplImg.some((m) => m.id === 'xpl:grok-imagine-image'));

  const xplVideo = VIDEO_MODEL_OPTIONS.filter((m) => m.id.startsWith('xpl:'));
  assert.equal(xplVideo.length, 6);
  assert.ok(xplVideo.some((m) => m.id === 'xpl:veo-3.1-generate-preview'));
  assert.ok(xplVideo.some((m) => m.id === 'xpl:grok-imagine-video-1.5'));

  const bansosChat = CHAT_MODEL_OPTIONS.filter((m) => m.id.startsWith('bansos:'));
  const numesChat = CHAT_MODEL_OPTIONS.filter((m) => m.id.startsWith('numes:'));
  assert.equal(bansosChat.length, 10);
  assert.equal(numesChat.length, 316);
  assert.ok(bansosChat.some((m) => m.id === 'bansos:gemini-4-carbon'));
  assert.ok(bansosChat.some((m) => m.id === 'bansos:claude-fable-5.2'));
  assert.ok(numesChat.some((m) => m.id === 'numes:deepseek/deepseek-v4.1-flash:free'));
  assert.ok(numesChat.some((m) => m.id === 'numes:amazon/ergo-1.0:free'));

  const anyChat = CHAT_MODEL_OPTIONS.filter((m) => m.id.startsWith('anymodel:'));
  const fmChat = CHAT_MODEL_OPTIONS.filter((m) => m.id.startsWith('freemodel:'));
  const fluxChat = CHAT_MODEL_OPTIONS.filter((m) => m.id.startsWith('llmflux:'));
  const aimlChat = CHAT_MODEL_OPTIONS.filter((m) => m.id.startsWith('aiml:'));
  assert.equal(anyChat.length, 91);
  assert.equal(fmChat.length, 6);
  assert.equal(fluxChat.length, 48);
  assert.equal(aimlChat.length, 365);
  assert.ok(anyChat.some((m) => m.id === 'anymodel:am/free'));
  assert.ok(fmChat.some((m) => m.id === 'freemodel:gpt-6-luna'));
  assert.ok(fluxChat.some((m) => m.id === 'llmflux:auto'));
  assert.ok(aimlChat.some((m) => m.id === 'aiml:openai/gpt-6.3-astra'));

  const anyImg = IMAGE_MODEL_OPTIONS.filter((m) => m.id.startsWith('anymodel:'));
  const fmImg = IMAGE_MODEL_OPTIONS.filter((m) => m.id.startsWith('freemodel:'));
  const aimlImg = IMAGE_MODEL_OPTIONS.filter((m) => m.id.startsWith('aiml:'));
  assert.equal(anyImg.length, 20);
  assert.equal(fmImg.length, 1);
  assert.equal(aimlImg.length, 130);
  assert.ok(anyImg.some((m) => m.id === 'anymodel:am/flux.2-klein-4b'));
  assert.ok(anyImg.some((m) => m.id === 'anymodel:xai/grok-imagine-image'));
  assert.ok(fmImg.some((m) => m.id === 'freemodel:sunburst-2.5'));

  const anyVid = VIDEO_MODEL_OPTIONS.filter((m) => m.id.startsWith('anymodel:'));
  const aimlVid = VIDEO_MODEL_OPTIONS.filter((m) => m.id.startsWith('aiml:'));
  assert.equal(anyVid.length, 14);
  assert.equal(aimlVid.length, 206);
  assert.ok(anyVid.some((m) => m.id === 'anymodel:xai/grok-imagine-video'));
  assert.ok(anyVid.some((m) => m.id === 'anymodel:anymedia/kling-3.0'));

  // Ensure no duplicate IDs in any catalog
  assert.equal(new Set(CHAT_MODEL_OPTIONS.map((m) => m.id)).size, CHAT_MODEL_OPTIONS.length);
  assert.equal(new Set(IMAGE_MODEL_OPTIONS.map((m) => m.id)).size, IMAGE_MODEL_OPTIONS.length);
  assert.equal(new Set(VIDEO_MODEL_OPTIONS.map((m) => m.id)).size, VIDEO_MODEL_OPTIONS.length);
});


