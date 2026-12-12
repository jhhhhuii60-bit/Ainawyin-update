import type { AIModelItem, ToolCategoryId, ToolItem } from './types.ts';

export interface CategorySectionMeta {
  id: ToolCategoryId;
  number: string;
  partLabel: string;
  title: string;
  heroTitle: string;
  heroSummary: string;
  sectionSummary: string;
  accentColor: string;
  prosTitle?: string;
  pros?: string[];
  consTitle?: string;
  cons?: string[];
  updateNotice: string;
}

export const CATEGORY_SECTIONS: CategorySectionMeta[] = [
  {
    id: 'ai-tao-video',
    number: '01',
    partLabel: 'Phần 1',
    title: 'AI tạo video',
    heroTitle: 'Phần 1: AI tạo video',
    heroSummary: 'Biến câu chữ hoặc hình ảnh thành video có chuyển động, âm thanh và lời thoại.',
    sectionSummary:
      'Chỉ cần mô tả bằng lời hoặc tải lên một bức ảnh, AI sẽ dựng thành video ngắn có chuyển động, âm thanh, thậm chí cả lời thoại — không cần máy quay hay kỹ năng dựng phim.',
    accentColor: 'orange',
    prosTitle: 'Ưu điểm của AI tạo video',
    pros: [
      'Không cần máy quay, diễn viên hay kỹ năng dựng phim',
      'Tạo biến thể nhanh: nhiều phong cách, nhiều ngôn ngữ',
      'Tiết kiệm chi phí so với quay dựng truyền thống',
      'Một số nền tảng cho dùng thử miễn phí mỗi ngày',
    ],
    consTitle: 'Nhược điểm cần lưu ý',
    cons: [
      'Clip miễn phí thường ngắn (4–10 giây) và có hình mờ',
      'Chuyển động phức tạp dễ lỗi, cần tạo lại vài lần',
      'Quyền sử dụng thương mại bị giới hạn ở gói miễn phí',
      'Giờ cao điểm có thể xếp hàng hoặc bị chặn tạo video',
    ],
    updateNotice:
      'Ứng dụng Sora của OpenAI đã đóng cửa từ 26/4/2026 (API ngừng từ 24/9/2026) — hãy cảnh giác với các trang quảng cáo “Sora miễn phí”. Hiện Google Flow là lựa chọn miễn phí ổn định nhất với 50 điểm mỗi ngày.',
  },
  {
    id: 'ai-tao-code',
    number: '02',
    partLabel: 'Phần 2',
    title: 'AI tạo code',
    heroTitle: 'Phần 2: AI tạo code',
    heroSummary: 'Viết, giải thích, sửa lỗi code hoặc dựng cả ứng dụng chỉ từ một đoạn mô tả.',
    sectionSummary:
      'Từ gợi ý từng dòng code ngay trong trình soạn thảo đến tác tử AI tự dựng cả trang web, ứng dụng — bạn chỉ cần mô tả ý tưởng bằng tiếng Việt.',
    accentColor: 'emerald',
    updateNotice:
      'Năm 2026 thay đổi rất nhiều: Gemini CLI và Gemini Code Assist bản cá nhân ngừng miễn phí từ 18/6/2026 (Google chuyển sang Antigravity), Windsurf đổi tên thành Devin Desktop, Cursor trở thành Grok Build từ 30/11/2026 và Amazon Q Developer đã đóng đăng ký miễn phí (thay bằng Kiro).',
  },
  {
    id: 'ai-tao-hinh-anh',
    number: '03',
    partLabel: 'Phần 3',
    title: 'AI tạo hình ảnh',
    heroTitle: 'Phần 3: AI tạo hình ảnh',
    heroSummary: 'Tạo ảnh minh họa, poster, logo hay chỉnh sửa ảnh chỉ bằng lời mô tả.',
    sectionSummary:
      'Tạo ảnh minh họa, ảnh sản phẩm, poster, logo hoặc chỉnh sửa ảnh có sẵn chỉ bằng lời mô tả — từ phong cách chân thực, điện ảnh đến hoạt hình, vector.',
    accentColor: 'purple',
    updateNotice:
      'Nano Banana 2 (Gemini) và ChatGPT Images 2.6 đều đã dùng được ở gói miễn phí; Bing Image Creator vẫn là nơi cho nhiều lượt tạo ảnh miễn phí nhất (15 lượt nhanh mỗi ngày).',
  },
  {
    id: 'ai-tao-nhac',
    number: '04',
    partLabel: 'Phần 4',
    title: 'Tạo nhạc, công cụ AI',
    heroTitle: 'Phần 4: Tạo nhạc, công cụ AI',
    heroSummary: 'Sáng tác nhạc, beat, hiệu ứng âm thanh và giọng hát chỉ bằng mô tả hoặc lời bài hát.',
    sectionSummary:
      'Mô tả phong cách, cảm xúc hoặc dán lời bài hát — AI sẽ soạn nhạc, phối khí, tạo beat và cả giọng hát. Phù hợp làm nhạc nền video, podcast, game hoặc thử nghiệm sáng tác.',
    accentColor: 'lime',
    updateNotice:
      'Các nền tảng nhạc AI thường giới hạn lượt tạo mỗi ngày và yêu cầu tài khoản; hãy đọc kỹ quyền sử dụng thương mại trước khi dùng cho video quảng cáo hoặc sản phẩm bán ra.',
  },
];

export const TIPS_LIST = [
  {
    number: '01',
    title: 'Tận dụng điểm làm mới mỗi ngày',
    description:
      'Google Flow, Dreamina, PixVerse, Krea, Leonardo… đều tặng điểm hằng ngày và không cộng dồn. Xoay vòng vài công cụ để có nhiều lượt tạo hơn mà không tốn đồng nào.',
  },
  {
    number: '02',
    title: 'Viết câu lệnh càng chi tiết càng tốt',
    description:
      'Mô tả rõ chủ thể, bối cảnh, ánh sáng, góc máy và phong cách. Với video, thêm chuyển động và âm thanh; với code, nêu rõ ngôn ngữ, thư viện và kết quả mong muốn.',
  },
  {
    number: '03',
    title: 'Kiểm tra quyền sử dụng',
    description:
      'Nhiều gói miễn phí gắn hình mờ hoặc cấm dùng thương mại (Kling, Vidu, Recraft…). Nếu dùng cho kinh doanh, hãy ưu tiên Adobe Firefly, Leonardo.Ai và luôn đọc kỹ điều khoản.',
  },
  {
    number: '04',
    title: 'Bảo vệ dữ liệu cá nhân',
    description:
      'Đừng dán mật khẩu, khóa API hay dữ liệu khách hàng vào chatbot. Một số dịch vụ dùng nội dung miễn phí để huấn luyện — hãy tắt tùy chọn này trong phần cài đặt nếu có.',
  },
];

export const INITIAL_TOOLS: ToolItem[] = [
  {
    "id": "tool-1",
    "name": "Infinall Ai Video",
    "provider": "OriMind Pvt Ltd",
    "url": "https://infinall.ai/",
    "domain": "infinall.ai",
    "category": "ai-tao-video",
    "featured": true,
    "badges": [
      "Miễn phí hoàn toàn"
    ],
    "description": "Free tạo video với 4 model Ltx 2.5 pro,Kling v3 pro,minimax h3 max,minimax h3 turbo",
    "freeTierNote": "Gói miễn phí: Không giới hạn",
    "pros": [
      "Không giới hạn"
    ],
    "cons": [
      "Web tạo dễ lỗi",
      "Nên dùng máy tính để tạo video"
    ],
    "visits": 0
  },
  {
    "id": "tool-2",
    "name": "Seedance",
    "provider": "ByteDance",
    "url": "https://seedance3ai.ai/",
    "domain": "seedance3ai.ai",
    "category": "ai-tao-video",
    "featured": true,
    "badges": [
      "Miễn phí có giới hạn"
    ],
    "description": "Model xịn nhất hiện tại,inbox chủ web để xin link tạo vì model này cần tổng hợp từ nhiều web",
    "freeTierNote": "Gói miễn phí: Có hạn mức",
    "warningNote": "Sử dụng tiết kiệm",
    "pros": [
      "Video cho ra điện ảnh",
      "Chất lượng tốt nhất"
    ],
    "cons": [
      "Đắt",
      "Khó tìm web(inbox chủ web qua zalo hoặc tiktok @nawyin25"
    ],
    "visits": 0
  },
  {
    "id": "tool-3",
    "name": "Vidogrid",
    "provider": "AINNATE LIMITED",
    "url": "https://vidogrid.ai/",
    "domain": "vidogrid.ai",
    "category": "ai-tao-video",
    "featured": true,
    "badges": [
      "Miễn phí có giới hạn"
    ],
    "description": "Tạo video ai nhiều model như Grok imagine 1.5,Grok imagine 1.5 lite,Muse và có thể là veo 3.1 fast",
    "freeTierNote": "Gói miễn phí: Có hạn mức",
    "pros": [
      "20 lượt free mỗi ngày cho grok",
      "50 lượt free mỗi ngày cho muse"
    ],
    "cons": [
      "Ít model để chọn"
    ],
    "visits": 0
  },
  {
    "id": "tool-4",
    "name": "Collart Ai",
    "provider": "Chưa rõ",
    "url": "https://collart.ai/invite?invite_code=AASB676K",
    "domain": "collart.ai",
    "category": "ai-tao-video",
    "featured": true,
    "badges": [
      "Miễn phí có giới hạn"
    ],
    "description": "Tạo video free nhiều,nhiều model",
    "freeTierNote": "Gói miễn phí: Có hạn mức",
    "pros": [
      "Miễn phí 3 video mỗi ngày",
      "Dễ kiếm credit",
      "Có thể chuyển sang model ai khác"
    ],
    "cons": [
      "Giá model khác khá cao",
      "Quảng cáo nhiều"
    ],
    "visits": 0
  },
  {
    "id": "tool-5",
    "name": "Fal ai",
    "provider": "Features & Labels, Inc.",
    "url": "https://www.google.com/url?sa=i&source=web&rct=j&url=https://fal.ai/&ved=2ahUKEwiZmoCwg8SYAxU87DgGHaMgC-4Qy_kOegYIAggPEAA&opi=89978449&cd&psig=AOvVaw1vbT9Wgeu7DftDp-1eNMYJ&ust=1796826744762000",
    "domain": "google.com",
    "category": "ai-tao-video",
    "featured": true,
    "badges": [
      "Miễn phí có giới hạn"
    ],
    "description": "Tạo video,tạo ảnh,code,...",
    "freeTierNote": "Gói miễn phí: Có hạn mức",
    "pros": [
      "Miễn phí,nhiều model và tính năng"
    ],
    "cons": [
      "Giới hạn lượt tạo mỗi ngày(có thể tính theo 24 giờ)"
    ],
    "visits": 0
  },
  {
    "id": "tool-6",
    "name": "Google Flow",
    "provider": "Google",
    "url": "https://flow.google.com/",
    "domain": "flow.google.com",
    "category": "ai-tao-video",
    "featured": false,
    "badges": [
      "Miễn phí có giới hạn"
    ],
    "description": "Công cụ làm phim AI của Google chạy Veo 3.1 và Gemini Omni: tạo clip 4–10 giây có âm thanh, lời thoại rồi ghép các cảnh thành phim ngắn.",
    "freeTierNote": "Gói miễn phí: 50 điểm mỗi ngày cho mọi tài khoản Google — khoảng 5 clip Veo 3.1 Lite 720p.",
    "warningNote": "Cần từ 18 tuổi. Giờ cao điểm (khoảng 21h–24h giờ Việt Nam) tài khoản miễn phí có thể bị tạm khóa tạo video; video tạo tại Việt Nam tự động gắn hình mờ.",
    "pros": [
      "Miễn phí 50 credit mỗi ngày",
      "Clip có âm thanh, lời thoại",
      "Chất lượng Veo 3.1,Omni flash 1.2 rất tốt"
    ],
    "cons": [
      "Giờ cao điểm có thể bị chặn",
      "Video ở Việt Nam có hình mờ",
      "Clip chỉ 4–10 giây"
    ],
    "features": [
      "Văn bản thành video",
      "Ảnh thành video",
      "Có âm thanh"
    ],
    "visits": 0
  },
  {
    "id": "tool-7",
    "name": "Vivix Ai",
    "provider": "Vivix",
    "url": "https://platform.vivix.ai/pricing",
    "domain": "platform.vivix.ai",
    "category": "ai-tao-video",
    "featured": false,
    "badges": [
      "Miễn phí có giới hạn"
    ],
    "description": "Tạo video credit rẻ",
    "freeTierNote": "Gói miễn phí: Có hạn mức",
    "warningNote": "Lựa chọn thông số ai phù hợp,tránh phí credit,model tạo là vivix w1.2",
    "pros": [
      "Cho credit nhiều",
      "Phí credit rẻ,tạo được nhiều giây"
    ],
    "cons": [
      "Credit có giới hạn",
      "Chỉ có model vivix w1.2"
    ],
    "visits": 0
  },
  {
    "id": "tool-8",
    "name": "Pavo Ai",
    "provider": "SINGAPORE SAPIENS TECHNOLOGY PTE. LTD.",
    "url": "https://app.pavoai.com/",
    "domain": "app.pavoai.com",
    "category": "ai-tao-video",
    "featured": false,
    "badges": [
      "Miễn phí có giới hạn"
    ],
    "description": "Tạo video ai,model agnes video 2.5 flash bản free",
    "freeTierNote": "Gói miễn phí: Có hạn mức",
    "pros": [
      "Miễn phí,tạo được video 12 giây"
    ],
    "cons": [
      "Chỉ free model agnes video 2.5 flash",
      "Có giới hạn lượt tạo(khá ít)"
    ],
    "visits": 0
  },
  {
    "id": "tool-9",
    "name": "Meta AI (Vibes)",
    "provider": "Meta",
    "url": "https://www.meta.ai/",
    "domain": "meta.ai",
    "category": "ai-tao-video",
    "featured": false,
    "badges": [
      "Miễn phí có giới hạn"
    ],
    "description": "Tạo video AI hoặc làm ảnh chuyển động ngay trong ứng dụng Meta AI, remix video trên bảng tin Vibes, thêm nhạc rồi chia sẻ lên Facebook, Instagram.",
    "freeTierNote": "Gói miễn phí: Miễn phí trong giới hạn sử dụng hằng ngày (Meta không công bố con số cụ thể).",
    "pros": [
      "Không cần thẻ, dùng ngay trong ứng dụng Meta",
      "Remix và thêm nhạc nhanh",
      "Chia sẻ thẳng lên Instagram, Facebook"
    ],
    "cons": [
      "Không công bố hạn mức cụ thể",
      "Chất lượng thay đổi theo khu vực",
      "Phụ thuộc tài khoản mạng xã hội"
    ],
    "features": [
      "Văn bản thành video",
      "Ảnh thành video",
      "Thêm nhạc"
    ],
    "visits": 0
  },
  {
    "id": "tool-10",
    "name": "Kling AI",
    "provider": "Kuaishou",
    "url": "https://kling.ai/",
    "domain": "kling.ai",
    "category": "ai-tao-video",
    "featured": false,
    "badges": [
      "Miễn phí có giới hạn"
    ],
    "description": "Mô hình Kling 3.0 nổi tiếng với chuyển động chân thực, góc máy điện ảnh; tạo video từ ảnh và giữ nhân vật nhất quán qua nhiều cảnh.",
    "freeTierNote": "Gói miễn phí: Gói Basic 0đ dùng điểm tặng khi đăng ký và theo các đợt khuyến mãi, sự kiện (số lượng thay đổi theo thời điểm).",
    "warningNote": "Bản miễn phí tối đa 720p, có hình mờ và không được dùng thương mại.",
    "pros": [
      "Chuyển động và góc máy điện ảnh",
      "Giữ nhân vật nhất quán",
      "Nhiều mẫu đẹp cho mạng xã hội"
    ],
    "cons": [
      "Không có credit miễn phí cố định hằng tháng",
      "Tối đa 720p kèm hình mờ",
      "Không dùng thương mại"
    ],
    "features": [
      "Văn bản thành video",
      "Ảnh thành video",
      "Chất lượng điện ảnh"
    ],
    "visits": 0
  },
  {
    "id": "tool-11",
    "name": "PixVerse",
    "provider": "PixVerse",
    "url": "https://pixverse.ai/",
    "domain": "pixverse.ai",
    "category": "ai-tao-video",
    "featured": false,
    "badges": [
      "Miễn phí có giới hạn"
    ],
    "description": "Chuyên video ngắn kiểu mạng xã hội: hiệu ứng viral, phong cách anime, mẫu dựng sẵn — tạo từ văn bản hoặc ảnh chỉ với vài cú nhấp.",
    "freeTierNote": "Gói miễn phí: 60 điểm khi đăng ký + 30 điểm làm mới mỗi ngày (tối đa 540p).",
    "warningNote": "Video miễn phí có hình mờ; nên tắt âm thanh hoặc hạ độ phân giải để đủ điểm tạo clip.",
    "pros": [
      "Nhiều hiệu ứng viral có sẵn",
      "Tạo video từ ảnh hoặc văn bản",
      "30 credit miễn phí mỗi ngày"
    ],
    "cons": [
      "Chỉ tối đa 540p ở gói miễn phí",
      "Có hình mờ",
      "Điểm mỗi clip khá cao"
    ],
    "features": [
      "Hiệu ứng viral",
      "Anime",
      "Ảnh thành video"
    ],
    "visits": 0
  },
  {
    "id": "tool-12",
    "name": "Corbuscinema",
    "provider": "Chưa rõ",
    "url": "https://app.corbuscinema.ai/?auth_error=expired",
    "domain": "app.corbuscinema.ai",
    "category": "ai-tao-video",
    "featured": false,
    "badges": [
      "Miễn phí có giới hạn"
    ],
    "description": "Tạo video ai",
    "freeTierNote": "Gói miễn phí: Có hạn mức",
    "pros": [
      "Nhiều credit",
      "Có cho model"
    ],
    "cons": [
      "Khá ít model credit thâpd"
    ],
    "visits": 0
  },
  {
    "id": "tool-13",
    "name": "Textideo",
    "provider": "Chưa rõ",
    "url": "https://textideo.com/",
    "domain": "textideo.com",
    "category": "ai-tao-video",
    "featured": false,
    "badges": [
      "Miễn phí có giới hạn"
    ],
    "description": "Tạo video ai",
    "freeTierNote": "Gói miễn phí: Có hạn mức",
    "pros": [
      "Miễn phí credit",
      "Nhiều model ai"
    ],
    "cons": [
      "Ít credit"
    ],
    "visits": 0
  },
  {
    "id": "tool-14",
    "name": "HeyGen",
    "provider": "HeyGen",
    "url": "https://www.heygen.com/",
    "domain": "heygen.com",
    "category": "ai-tao-video",
    "featured": false,
    "badges": [
      "Miễn phí có giới hạn"
    ],
    "description": "Tạo video người dẫn ảo (avatar) đọc kịch bản, lồng tiếng và dịch video sang nhiều ngôn ngữ, có cả tiếng Việt — hợp làm video bán hàng, đào tạo.",
    "freeTierNote": "Gói miễn phí: 3 video mỗi tháng, mỗi video dài tối đa 1 phút.",
    "warningNote": "Video miễn phí có hình mờ HeyGen.",
    "pros": [
      "Người dẫn ảo đọc kịch bản",
      "Dịch và lồng tiếng nhiều ngôn ngữ",
      "Có tiếng Việt"
    ],
    "cons": [
      "Chỉ 3 video mỗi tháng",
      "Mỗi video tối đa 1 phút",
      "Có hình mờ HeyGen"
    ],
    "features": [
      "Người dẫn ảo",
      "Lồng tiếng",
      "Hỗ trợ tiếng Việt"
    ],
    "visits": 0
  },
  {
    "id": "tool-15",
    "name": "Vidu",
    "provider": "Shengshu",
    "url": "https://www.vidu.com/",
    "domain": "vidu.com",
    "category": "ai-tao-video",
    "featured": false,
    "badges": [
      "Miễn phí có giới hạn"
    ],
    "description": "Tạo video từ văn bản, ảnh hoặc nhiều ảnh tham chiếu để giữ nhân vật và bối cảnh nhất quán — hợp làm hoạt hình, video kể chuyện.",
    "freeTierNote": "Gói miễn phí: Điểm dùng thử khi đăng ký + điểm thưởng khi đăng nhập mỗi ngày.",
    "warningNote": "Thường chỉ tạo được 1 video một tài khoản google",
    "pros": [
      "Giữ nhân vật qua nhiều ảnh tham chiếu",
      "Hợp làm hoạt hình kể chuyện",
      "Có thưởng điểm đăng nhập hằng ngày"
    ],
    "cons": [
      "Tối đa 720p",
      "Có hình mờ ở góc",
      "Không được dùng thương mại",
      "Thường chỉ tạo được 1 video một tài khoản google"
    ],
    "features": [
      "Ảnh tham chiếu",
      "Hoạt hình",
      "Ảnh thành video"
    ],
    "visits": 0
  },
  {
    "id": "tool-16",
    "name": "Pollo ai",
    "provider": "COCOSOFT TECHNOLOGY PTE. LTD.",
    "url": "https://pollo.ai/app-install?code=z5Wb4c&coverNumber=Invitation_4",
    "domain": "pollo.ai",
    "category": "ai-tao-video",
    "featured": false,
    "badges": [
      "Miễn phí có giới hạn"
    ],
    "description": "Tạo video",
    "freeTierNote": "Gói miễn phí: Có hạn mức",
    "pros": [
      "Miễn phí credit mỗi ngày",
      "Nhiều model ai"
    ],
    "cons": [
      "Credit ít"
    ],
    "visits": 0
  },
  {
    "id": "tool-17",
    "name": "Phai-M1",
    "provider": "Phancy",
    "url": "https://phai.phanthy.com/console",
    "domain": "phai.phanthy.com",
    "category": "ai-tao-video",
    "featured": false,
    "badges": [
      "Miễn phí hoàn toàn",
      "Không cần đăng ký"
    ],
    "description": "Tạo video",
    "freeTierNote": "Gói miễn phí: Chưa rõ",
    "pros": [
      "Miễn phí",
      "Có thể không giới hạn"
    ],
    "cons": [
      "Dễ lỗi không tạo được video"
    ],
    "visits": 0
  },
  {
    "id": "tool-18",
    "name": "ByteDance seedance 1.0 pro",
    "provider": "ByteDance",
    "url": "https://ai.byteplus.com/en/playground/model",
    "domain": "ai.byteplus.com",
    "category": "ai-tao-video",
    "featured": false,
    "badges": [
      "Miễn phí có giới hạn"
    ],
    "description": "Tạo video từ seedance,chỉ free bản 1.0 pro",
    "freeTierNote": "Gói miễn phí: Có hạn mức 2 triệu credit",
    "pros": [
      "2 triệu credit"
    ],
    "cons": [
      "Model cũ",
      "Có thể không tạo được âm thanh bản free",
      "Giao diện khó dùng"
    ],
    "visits": 0
  },
  {
    "id": "tool-19",
    "name": "Muselab Ai",
    "provider": "Shotcut Video Workshop",
    "url": "https://play.google.com/store/apps/details?id=ai.photo.generator.editor.fotos.ai.image.app.free",
    "domain": "play.google.com",
    "category": "ai-tao-video",
    "featured": false,
    "badges": [
      "Miễn phí có giới hạn"
    ],
    "description": "Tạo video ai",
    "freeTierNote": "Gói miễn phí: Có hạn mức",
    "pros": [
      "Miễn phí mỗi ngày",
      "Cho free nhiều credit"
    ],
    "cons": [
      "Quảng cáo quá nhiều",
      "Không có sự lựa chọn về model tạo video"
    ],
    "visits": 0
  },
  {
    "id": "tool-20",
    "name": "Lets Gen",
    "provider": "Chưa rõ",
    "url": "https://letsgen.app/studio/home",
    "domain": "letsgen.app",
    "category": "ai-tao-video",
    "featured": false,
    "badges": [
      "Miễn phí có giới hạn"
    ],
    "description": "Tạo video ai",
    "freeTierNote": "Gói miễn phí: Có hạn mức",
    "pros": [
      "Free nhiều credit",
      "Có model free không giới hạn"
    ],
    "cons": [
      "Web dễ lỗi"
    ],
    "visits": 0
  },
  {
    "id": "tool-21",
    "name": "Muse ai",
    "provider": "Meta",
    "url": "https://muse.ai/",
    "domain": "muse.ai",
    "category": "ai-tao-video",
    "featured": false,
    "badges": [
      "Miễn phí có giới hạn"
    ],
    "description": "Tạo video ai",
    "freeTierNote": "Gói miễn phí: Có hạn mức",
    "pros": [
      "Miễn phí rất nhiều token",
      "Có thể tạo nhiều video cùng lúc"
    ],
    "cons": [
      "Thường chỉ 1 video 10s",
      "Khó đăng ký tài khoản(fake vpn)"
    ],
    "visits": 0
  },
  {
    "id": "tool-22",
    "name": "Viggle ai",
    "provider": "WarpEngine Canada Inc",
    "url": "https://viggle.ai/",
    "domain": "viggle.ai",
    "category": "ai-tao-video",
    "featured": false,
    "badges": [
      "Miễn phí có giới hạn"
    ],
    "description": "Motion video",
    "freeTierNote": "Gói miễn phí: Có hạn mức",
    "warningNote": "App này chỉ có thay đổi người vào chuyển động",
    "pros": [
      "Miễn phí hằng ngày"
    ],
    "cons": [
      "Có hình mờ",
      "Chỉ tạo được video dạng thay đổi người vào chuyển động(motion)"
    ],
    "visits": 0
  },
  {
    "id": "tool-23",
    "name": "taaft",
    "provider": "Andrei Nedelcu",
    "url": "https://theresanaiforthat.com/",
    "domain": "theresanaiforthat.com",
    "category": "ai-tao-video",
    "featured": false,
    "badges": [
      "Miễn phí có giới hạn"
    ],
    "description": "Tạo video ai",
    "freeTierNote": "Gói miễn phí: Có hạn mức",
    "pros": [
      "Miễn phí 100 video mỗi ngày",
      "Nhiều tùy chọn về tính năng"
    ],
    "cons": [
      "Không ghép được trẻ vị thành niên(như đăng thuận,thiên hoàng,...)"
    ],
    "visits": 0
  },
  {
    "id": "tool-24",
    "name": "Findfreeai",
    "provider": "Chưa rõ",
    "url": "https://www.findfreeai.com/tools/ai-text-to-video/",
    "domain": "findfreeai.com",
    "category": "ai-tao-video",
    "featured": false,
    "badges": [
      "Miễn phí có giới hạn"
    ],
    "description": "Đa nằn",
    "freeTierNote": "Gói miễn phí: Có hạn mức",
    "pros": [
      "Miễn phí hằng ngày",
      "Nhiều model và tính năng"
    ],
    "cons": [
      "Khá ít credit"
    ],
    "visits": 0
  },
  {
    "id": "tool-25",
    "name": "Runninghub",
    "provider": "Haimayun",
    "url": "https://www.runninghub.ai/runow/home?mode=video&model=grp_5947bf0b6892",
    "domain": "runninghub.ai",
    "category": "ai-tao-video",
    "featured": false,
    "badges": [
      "Miễn phí có giới hạn"
    ],
    "description": "Tạo video ai nhiều model",
    "freeTierNote": "Gói miễn phí: Có hạn mức",
    "pros": [
      "Miễn phí 1 lượt tạo mỗi ngày",
      "Nhiều model",
      "Có cho credit"
    ],
    "cons": [
      "Chỉ free 1 lần/ngày cho minimax h3",
      "Cho ít credit(30 credit)"
    ],
    "visits": 0
  },
  {
    "id": "tool-26",
    "name": "Infinall Ai",
    "provider": "OriMind Pvt Ltd",
    "url": "https://infinall.ai/",
    "domain": "infinall.ai",
    "category": "ai-tao-code",
    "featured": true,
    "badges": [
      "Miễn phí hoàn toàn"
    ],
    "description": "Tạo được hình ảnh,code,video,hình ảnh,mọi thứ không giới hạn",
    "freeTierNote": "Gói miễn phí: Nhiều model free không giới hạn",
    "warningNote": "App hơi lag,thường gặp lỗi",
    "pros": [
      "Tạo không giới hạn",
      "Nhiều model free",
      "Tất cả trong 1"
    ],
    "cons": [
      "App lag",
      "Thường gặp lỗi"
    ],
    "visits": 0
  },
  {
    "id": "tool-27",
    "name": "Arena",
    "provider": "Arena (LMArena)",
    "url": "https://arena.ai/",
    "domain": "arena.ai",
    "category": "ai-tao-code",
    "featured": true,
    "badges": [
      "Miễn phí hoàn toàn"
    ],
    "description": "Trò chuyện và so sánh trực tiếp câu trả lời của các mô hình AI hàng đầu — tiện để thử xem mô hình nào viết code, dựng web tốt nhất.",
    "freeTierNote": "Gói miễn phí: Miễn phí, mở trình duyệt là dùng được ngay.",
    "warningNote": "Tạo được hình ảnh,mọi thứ free Tạo video giới hạn mỗi ngày",
    "features": [
      "So sánh mô hình",
      "Nhiều mô hình",
      "Tạo web"
    ],
    "visits": 0
  },
  {
    "id": "tool-28",
    "name": "Qwen ai",
    "provider": "Alibaba",
    "url": "https://play.google.com/store/apps/details?id=com.tongyi.intl",
    "domain": "play.google.com",
    "category": "ai-tao-code",
    "featured": true,
    "badges": [
      "Miễn phí có giới hạn"
    ],
    "description": "Đa dạng",
    "freeTierNote": "Gói miễn phí: Có hạn mức",
    "pros": [
      "Miễn phí mỗi ngày",
      "Model trả lời khá tốt"
    ],
    "cons": [
      "Có giới hạn",
      "Không thể bằng Claude fable 5.2 hay chatgpt 6.2 astra được"
    ],
    "visits": 0
  },
  {
    "id": "tool-29",
    "name": "ChatGPT & Codex",
    "provider": "OpenAI",
    "url": "https://chatgpt.com/",
    "domain": "chatgpt.com",
    "category": "ai-tao-code",
    "featured": false,
    "badges": [
      "Miễn phí có giới hạn"
    ],
    "description": "Hỏi đáp, giải thích và sửa lỗi code cùng ChatGPT; Codex là tác tử lập trình làm việc trực tiếp trên dự án của bạn qua ứng dụng máy tính.",
    "freeTierNote": "Gói miễn phí: Gói Free dùng hằng ngày; Codex có trong gói Free (đang mở dần, giới hạn không công bố).",
    "features": [
      "Chatbot",
      "Agent",
      "Giải thích code"
    ],
    "visits": 0
  },
  {
    "id": "tool-30",
    "name": "Claude",
    "provider": "Anthropic",
    "url": "https://claude.ai/",
    "domain": "claude.ai",
    "category": "ai-tao-code",
    "featured": false,
    "badges": [
      "Miễn phí có giới hạn"
    ],
    "description": "Nổi tiếng viết code sạch và giải thích cặn kẽ; Artifacts cho xem trước trang web, ứng dụng nhỏ ngay trong khung chat, có chạy code.",
    "freeTierNote": "Gói miễn phí: Dùng mô hình Sonnet và Haiku; hạn mức làm mới mỗi 5 giờ và theo tuần.",
    "warningNote": "Claude Code (bản dòng lệnh) chỉ có ở gói trả phí.",
    "features": [
      "Chatbot",
      "Artifacts",
      "Viết code sạch"
    ],
    "visits": 0
  },
  {
    "id": "tool-31",
    "name": "DeepSeek",
    "provider": "DeepSeek",
    "url": "https://chat.deepseek.com/",
    "domain": "chat.deepseek.com",
    "category": "ai-tao-code",
    "featured": false,
    "badges": [
      "Miễn phí hoàn toàn"
    ],
    "description": "Chatbot mạnh về lập luận, toán và lập trình; nhận được đoạn code, tài liệu rất dài (ngữ cảnh tới 1 triệu token), có chế độ DeepThink.",
    "freeTierNote": "Gói miễn phí: Miễn phí hoàn toàn — không có gói trả phí cho bản chat.",
    "warningNote": "Dữ liệu được lưu tại Trung Quốc và có thể dùng để huấn luyện; đừng dán thông tin nhạy cảm.",
    "features": [
      "Chatbot",
      "Lập luận",
      "Ngữ cảnh dài"
    ],
    "visits": 0
  },
  {
    "id": "tool-32",
    "name": "Bolt.new",
    "provider": "StackBlitz",
    "url": "https://bolt.new/",
    "domain": "bolt.new",
    "category": "ai-tao-code",
    "featured": false,
    "badges": [
      "Miễn phí có giới hạn"
    ],
    "description": "Mô tả ý tưởng là có ngay web, app full-stack chạy trên trình duyệt: có cơ sở dữ liệu, đăng nhập, hosting và đồng bộ GitHub.",
    "freeTierNote": "Gói miễn phí: 1 triệu token mỗi tháng (tối đa 300.000 token/ngày); đăng web công khai kèm huy hiệu Bolt.",
    "features": [
      "Tạo ứng dụng",
      "Full-stack",
      "Hosting miễn phí"
    ],
    "visits": 1
  },
  {
    "id": "tool-33",
    "name": "Grok Build (trước là Cursor)",
    "provider": "SpaceX AI",
    "url": "https://cursor.com/",
    "domain": "cursor.com",
    "category": "ai-tao-code",
    "featured": false,
    "badges": [
      "Miễn phí có giới hạn"
    ],
    "description": "Trình soạn thảo code AI nổi tiếng Cursor, đổi tên thành Grok Build từ 30/11/2026: trò chuyện với cả dự án, tác tử AI sửa nhiều file cùng lúc.",
    "freeTierNote": "Gói miễn phí: Gói Free có số lượt chat và agent giới hạn (không công bố con số).",
    "features": [
      "Trình soạn thảo AI",
      "Agent",
      "Sửa nhiều file"
    ],
    "visits": 0
  },
  {
    "id": "tool-34",
    "name": "opencode",
    "provider": "Cộng đồng mã nguồn mở",
    "url": "https://opencode.ai/",
    "domain": "opencode.ai",
    "category": "ai-tao-code",
    "featured": false,
    "badges": [
      "Mã nguồn mở"
    ],
    "description": "Terminal",
    "freeTierNote": "Gói miễn phí: Miễn phí; có mô hình Zen miễn phí trong thời gian giới hạn hoặc dùng mô hình chạy cục bộ.",
    "features": [
      "Mã nguồn mở",
      "Terminal",
      "Mô hình cục bộ"
    ],
    "visits": 1
  },
  {
    "id": "tool-35",
    "name": "Gemini code",
    "provider": "Google",
    "url": "https://gemini.google.com/?hl=vi",
    "domain": "gemini.google.com",
    "category": "ai-tao-code",
    "featured": false,
    "badges": [
      "Miễn phí có giới hạn"
    ],
    "description": "Đa năng",
    "freeTierNote": "Gói miễn phí: Có hạn mức",
    "pros": [
      "Nhanh chóng",
      "Tiện lợi",
      "Trả lời ở mức bình thường-khá"
    ],
    "cons": [
      "Giới hạn model",
      "Prompt tạo không quá hay đối với bản free"
    ],
    "visits": 1
  },
  {
    "id": "tool-36",
    "name": "Arena ai image",
    "provider": "Arena Intelligence, Inc.",
    "url": "https://arena.ai/",
    "domain": "arena.ai",
    "category": "ai-tao-hinh-anh",
    "featured": true,
    "badges": [
      "Miễn phí hoàn toàn"
    ],
    "description": "Tạo ảnh,viết code,tạo web,video,...",
    "freeTierNote": "Gói miễn phí: Có giới hạn vài tính năng",
    "pros": [
      "Miễn phí hằng ngày",
      "Nhiều model xịn",
      "Giao diện dễ dùng"
    ],
    "cons": [
      "Chưa rõ"
    ],
    "visits": 0
  },
  {
    "id": "tool-37",
    "name": "Perchance AI",
    "provider": "Perchance",
    "url": "https://perchance.org/ai-text-to-image-generator",
    "domain": "perchance.org",
    "category": "ai-tao-hinh-anh",
    "featured": true,
    "badges": [
      "Miễn phí hoàn toàn",
      "Không cần đăng ký"
    ],
    "description": "Tạo ảnh ngay trên trình duyệt: không cần đăng ký, không giới hạn số lượng, không hình mờ — trang duy trì bằng quảng cáo.",
    "freeTierNote": "Gói miễn phí: Miễn phí hoàn toàn, không giới hạn số ảnh.",
    "features": [
      "Không giới hạn",
      "Không hình mờ",
      "Nhanh gọn"
    ],
    "visits": 0
  },
  {
    "id": "tool-38",
    "name": "Google Gemini (Nano Banana 2)",
    "provider": "Google",
    "url": "https://gemini.google.com/",
    "domain": "gemini.google.com",
    "category": "ai-tao-hinh-anh",
    "featured": true,
    "badges": [
      "Miễn phí có giới hạn"
    ],
    "description": "Tạo và chỉnh sửa ảnh bằng lời nói tiếng Việt với Nano Banana 2: đổi phông nền, ghép ảnh, giữ khuôn mặt nhân vật nhất quán.",
    "freeTierNote": "Gói miễn phí: Hạn mức làm mới mỗi 5 giờ, có giới hạn theo tuần; ảnh tải về độ phân giải 1K.",
    "warningNote": "Ảnh ở gói miễn phí có hình mờ nhìn thấy được và dấu SynthID ẩn.",
    "features": [
      "Chỉnh sửa ảnh",
      "Giữ nhân vật",
      "Ra lệnh tiếng Việt"
    ],
    "visits": 0
  },
  {
    "id": "tool-39",
    "name": "ChatGPT Images",
    "provider": "OpenAI",
    "url": "https://chatgpt.com/",
    "domain": "chatgpt.com",
    "category": "ai-tao-hinh-anh",
    "featured": true,
    "badges": [
      "Miễn phí có giới hạn"
    ],
    "description": "ChatGPT Images 2.6 hiểu câu lệnh rất tốt, viết chữ trong ảnh chuẩn, sửa từng vùng chọn, tạo nền trong suốt và chỉnh ảnh qua nhiều lượt chat.",
    "freeTierNote": "Gói miễn phí: Có trong gói Free với giới hạn riêng cho việc tạo ảnh (không công bố số lượng).",
    "features": [
      "Hiểu câu lệnh tốt",
      "Sửa vùng chọn",
      "Nền trong suốt"
    ],
    "visits": 0
  },
  {
    "id": "tool-40",
    "name": "Grok Imagine",
    "provider": "SpaceX AI",
    "url": "https://grok.com/imagine",
    "domain": "grok.com",
    "category": "ai-tao-hinh-anh",
    "featured": false,
    "badges": [
      "Miễn phí có giới hạn"
    ],
    "description": "Tạo ảnh nhanh với nhiều phong cách ngay trong Grok, dùng tiện trên cả web và điện thoại.",
    "freeTierNote": "Gói miễn phí: Tài khoản miễn phí tạo được số lượng ảnh giới hạn; tạo video cần gói Premium.",
    "features": [
      "Tạo ảnh nhanh",
      "Ứng dụng di động"
    ],
    "visits": 0
  },
  {
    "id": "tool-41",
    "name": "Hugging Face Spaces",
    "provider": "Hugging Face",
    "url": "https://huggingface.co/spaces",
    "domain": "huggingface.co",
    "category": "ai-tao-hinh-anh",
    "featured": false,
    "badges": [
      "Mã nguồn mở",
      "Không cần đăng ký"
    ],
    "description": "FLUX",
    "freeTierNote": "Gói miễn phí: Miễn phí (có thể phải xếp hàng khi đông) hoặc tải mô hình về chạy trên máy.",
    "features": [
      "Mã nguồn mở",
      "FLUX",
      "Stable Diffusion"
    ],
    "visits": 0
  },
  {
    "id": "tool-42",
    "name": "Nâng cấp độ phân giải video 4k",
    "provider": "Chưa rõ",
    "url": "https://colab.research.google.com/github/yukioisbrave-cpu/Crownscaler/blob/main/CrownScaler.py#scrollTo=3CKu1P_J-765",
    "domain": "colab.research.google.com",
    "category": "ai-tao-nhac",
    "featured": true,
    "badges": [
      "Mã nguồn mở",
      "Không cần đăng ký"
    ],
    "description": "Nâng cấp chất lượng video lên 4k",
    "freeTierNote": "Gói miễn phí: Không giới hạn",
    "pros": [
      "Tạo tốt",
      "Tăng độ phân giải thật"
    ],
    "cons": [
      "Đôi lúc gặp lỗi"
    ],
    "visits": 0
  },
  {
    "id": "tool-43",
    "name": "Xoá logo video,ảnh",
    "provider": "WAPU HongKong Limited",
    "url": "https://logoremover.ai/vi",
    "domain": "logoremover.ai",
    "category": "ai-tao-nhac",
    "featured": true,
    "badges": [
      "Miễn phí hoàn toàn",
      "Không cần đăng ký"
    ],
    "description": "Công cụ hỗ trợ",
    "freeTierNote": "Gói miễn phí: Không giới hạn",
    "pros": [
      "Không giới hạn",
      "Xoá hình mờ ổn"
    ],
    "cons": [
      "Kết quả render ra nhanh hoặc đôi lúc chậm,nên tải app để theo dõi tốt nhất"
    ],
    "visits": 0
  },
  {
    "id": "tool-44",
    "name": "Ninja vpn",
    "provider": "ONLYAPPS",
    "url": "https://play.google.com/store/apps/details?id=app.ninjavpn.android",
    "domain": "play.google.com",
    "category": "ai-tao-nhac",
    "featured": true,
    "badges": [
      "Miễn phí hoàn toàn"
    ],
    "description": "Fake vpn mượt",
    "freeTierNote": "Gói miễn phí: Gần như không giới hạn",
    "pros": [
      "Fake vpn mượt,ít lag"
    ],
    "cons": [
      "Tốc độ mạng giảm khi bật vpn"
    ],
    "visits": 0
  },
  {
    "id": "tool-45",
    "name": "Everai",
    "provider": "Everai.vn",
    "url": "https://www.everai.vn/text-to-speech",
    "domain": "everai.vn",
    "category": "ai-tao-nhac",
    "featured": true,
    "badges": [
      "Miễn phí có giới hạn"
    ],
    "description": "Nhân bản giọng nói,tạo giọng nói từ văn bản,các tính năng về giọng",
    "freeTierNote": "Gói miễn phí: Có hạn mức credit",
    "pros": [
      "Miễn phí mỗi ngày",
      "Nhiều credit"
    ],
    "cons": [
      "Hiện chưa thấy nhược điểm"
    ],
    "visits": 0
  },
  {
    "id": "tool-46",
    "name": "Suno",
    "provider": "Suno",
    "url": "https://suno.com/",
    "domain": "suno.com",
    "category": "ai-tao-nhac",
    "featured": true,
    "badges": [
      "Miễn phí có giới hạn"
    ],
    "description": "Tạo bài hát hoàn chỉnh (nhạc, lời, giọng hát) chỉ từ một câu mô tả, hỗ trợ tiếng Việt và nhiều phong cách từ pop, rap đến lo-fi.",
    "freeTierNote": "Gói miễn phí: Gói miễn phí có số credit tạo nhạc mỗi ngày; mỗi credit thường cho một bài.",
    "warningNote": "Bài hát miễn phí chỉ dùng phi thương mại; muốn dùng thương mại cần gói trả phí.",
    "features": [
      "Tạo bài hát",
      "Có giọng hát",
      "Tiếng Việt"
    ],
    "visits": 0
  },
  {
    "id": "tool-47",
    "name": "ElevenLabs Music",
    "provider": "ElevenLabs",
    "url": "https://elevenlabs.io/music",
    "domain": "elevenlabs.io",
    "category": "ai-tao-nhac",
    "featured": false,
    "badges": [
      "Miễn phí có giới hạn"
    ],
    "description": "Tạo nhạc và giọng hát AI cùng nền tảng lồng tiếng, chuyển văn bản thành giọng nói cho video và podcast.",
    "freeTierNote": "Gói miễn phí: Gói miễn phí có số ký tự/lượt tạo giới hạn mỗi tháng.",
    "features": [
      "Giọng hát AI",
      "Lồng tiếng",
      "Podcast"
    ],
    "visits": 0
  },
  {
    "id": "tool-48",
    "name": "Gemini",
    "provider": "Google",
    "url": "https://gemini.google.com/?pli=1",
    "domain": "gemini.google.com",
    "category": "ai-tao-nhac",
    "featured": false,
    "badges": [
      "Miễn phí có giới hạn"
    ],
    "description": "Tạo nhạc,ảnh,văn bản,...",
    "freeTierNote": "Gói miễn phí: Miễn phí có giới hạn",
    "pros": [
      "Miễn phí mỗi ngày",
      "Nhập yêu cầu là tạo được,đơn giản,nhanh gọn"
    ],
    "cons": [
      "Giới hạn lượt tạo theo ngày",
      "Không có nhân bản giọng"
    ],
    "visits": 0
  },
  {
    "id": "tool-49",
    "name": "Vbee ai",
    "provider": "Công ty Cổ phần Dịch vụ và Giải pháp Xử lý Dữ liệu VBEE",
    "url": "https://vbee.vn/?srsltid=AY6E9634kMwQSSRpIBAwZoiX69_iwGcGKD1OWIX6hJsqR8mwaN_GubDe",
    "domain": "vbee.vn",
    "category": "ai-tao-nhac",
    "featured": false,
    "badges": [
      "Miễn phí có giới hạn"
    ],
    "description": "Tạo giọng nói có sẵn",
    "freeTierNote": "Gói miễn phí: Có hạn mức",
    "pros": [
      "Miễn phí mỗi ngày",
      "Nhiều giọng nổi"
    ],
    "cons": [
      "Giới hạn thời lượng",
      "Giới hạn credit"
    ],
    "visits": 0
  }
];

export const INITIAL_MODELS: AIModelItem[] = [
  {
    id: 'model-1',
    name: 'Gemini Flash',
    provider: 'Google',
    category: 'Ngôn ngữ & trò chuyện',
    featured: true,
    description:
      'Mô hình phản hồi nhanh của Google, hỗ trợ hỏi đáp, tóm tắt, đọc ảnh và tìm kiếm thông tin.',
    freeInfo:
      'Miễn phí: Dùng trong ứng dụng Gemini miễn phí; hạn mức tùy tài khoản và thay đổi theo thời điểm.',
    features: ['Phản hồi nhanh', 'Đa phương thức', 'Có tìm kiếm'],
    accessLabel: 'Dùng trực tuyến',
    url: 'https://gemini.google.com',
  },
  {
    id: 'model-2',
    name: 'Claude Sonnet',
    provider: 'Anthropic',
    category: 'Ngôn ngữ & trò chuyện',
    featured: true,
    description:
      'Mô hình ngôn ngữ cân bằng, nổi bật về viết lách, đọc tài liệu dài, phân tích và lập luận.',
    freeInfo:
      'Miễn phí: Truy cập qua Claude miễn phí; giới hạn sử dụng được làm mới theo chu kỳ.',
    note: 'Claude Code là sản phẩm riêng và có điều kiện truy cập khác với Claude trên web.',
    features: ['Viết lách', 'Phân tích', 'Tài liệu dài'],
    accessLabel: 'Dùng trực tuyến',
    url: 'https://claude.ai',
  },
  {
    id: 'model-3',
    name: 'DeepSeek V4',
    provider: 'DeepSeek',
    category: 'Ngôn ngữ & trò chuyện',
    featured: false,
    description:
      'Mô hình suy luận cho các câu hỏi nhiều bước, toán, khoa học và hỗ trợ lập trình.',
    freeInfo:
      'Miễn phí: Dùng miễn phí trên web và ứng dụng; hạn mức không công bố cố định.',
    note: 'Chính sách quyền riêng tư và nơi lưu trữ dữ liệu có thể khác khu vực; không gửi thông tin nhạy cảm.',
    features: ['Lập luận', 'Toán học', 'Ngữ cảnh dài'],
    accessLabel: 'Dùng trực tuyến',
    url: 'https://chat.deepseek.com',
  },
  {
    id: 'model-4',
    name: 'Qwen Coder',
    provider: 'Alibaba Cloud',
    category: 'Lập trình',
    featured: true,
    description:
      'Dòng mô hình tập trung vào sinh mã, giải thích code, sửa lỗi và hoàn thành tác vụ lập trình.',
    freeInfo:
      'Miễn phí: Có thể dùng miễn phí trên Qwen Chat hoặc thử mô hình mở qua Hugging Face; hạn mức tùy nền tảng.',
    features: ['Sinh code', 'Sửa lỗi', 'Mã nguồn mở'],
    accessLabel: 'Mã nguồn mở',
    url: 'https://chat.qwen.ai',
  },
  {
    id: 'model-5',
    name: 'Nano Banana 2',
    provider: 'Google',
    category: 'Tạo hình ảnh',
    featured: true,
    description:
      'Mô hình tạo và chỉnh sửa ảnh trong Gemini; có thể sửa ảnh bằng câu lệnh nhiều lượt.',
    freeInfo:
      'Miễn phí: Có hạn mức dùng trong Gemini miễn phí; số lượt thay đổi theo tài khoản và thời điểm.',
    note: 'Ảnh có thể mang dấu nhận diện nội dung do AI tạo.',
    features: ['Tạo ảnh', 'Chỉnh sửa ảnh', 'Câu lệnh tiếng Việt'],
    accessLabel: 'Dùng trực tuyến',
    url: 'https://gemini.google.com',
  },
  {
    id: 'model-6',
    name: 'GPT Image',
    provider: 'OpenAI',
    category: 'Tạo hình ảnh',
    featured: false,
    description:
      'Mô hình tạo ảnh qua hội thoại, hiểu yêu cầu nhiều chi tiết và chỉnh sửa theo phản hồi.',
    freeInfo:
      'Miễn phí: Có trong ChatGPT miễn phí với giới hạn riêng; ứng dụng sẽ báo khi cần chờ lượt tiếp theo.',
    features: ['Tạo ảnh', 'Sửa ảnh', 'Tạo qua hội thoại'],
    accessLabel: 'Dùng trực tuyến',
    url: 'https://chatgpt.com',
  },
  {
    id: 'model-7',
    name: 'FLUX (mô hình mở)',
    provider: 'Black Forest Labs',
    category: 'Tạo hình ảnh',
    featured: false,
    description:
      'Dòng mô hình tạo ảnh có thể chạy qua bản demo cộng đồng hoặc triển khai trên máy chủ riêng.',
    freeInfo:
      'Miễn phí: Dùng thử miễn phí trên một số bản demo Hugging Face; tự chạy mô hình cần phần cứng phù hợp.',
    note: 'Điều khoản sử dụng khác nhau theo từng phiên bản FLUX — kiểm tra giấy phép trước khi dùng thương mại.',
    features: ['Mã nguồn mở', 'Tùy chỉnh', 'Cộng đồng'],
    accessLabel: 'Mã nguồn mở',
    url: 'https://huggingface.co/spaces',
  },
  {
    id: 'model-8',
    name: 'Veo 3.1 Lite',
    provider: 'Google',
    category: 'Tạo video',
    featured: false,
    description:
      'Mô hình tạo video ngắn từ văn bản hoặc ảnh, có các chế độ chất lượng và thời lượng khác nhau.',
    freeInfo:
      'Miễn phí: Truy cập qua Google Flow với điểm miễn phí hằng ngày; số clip tùy mô hình và cài đặt.',
    note: 'Giờ cao điểm có thể bị giới hạn; chính sách hình mờ tùy khu vực.',
    features: ['Văn bản thành video', 'Ảnh thành video', 'Google Flow'],
    accessLabel: 'Dùng trực tuyến',
    url: 'https://flow.google.com',
  },
  {
    id: 'model-9',
    name: 'Seedance 2.0',
    provider: 'ByteDance',
    category: 'Tạo video',
    featured: false,
    description:
      'Mô hình video có thể kết hợp văn bản và hình ảnh tham chiếu để tạo cảnh có chuyển động.',
    freeInfo:
      'Miễn phí: Dùng qua Dreamina với điểm miễn phí làm mới theo ngày; hạn mức tùy khu vực.',
    note: 'Video miễn phí có thể gắn hình mờ và bị giới hạn quyền sử dụng thương mại.',
    features: ['Văn bản thành video', 'Ảnh tham chiếu', 'Dreamina'],
    accessLabel: 'Dùng trực tuyến',
    url: 'https://dreamina.capcut.com',
  },
  {
    id: 'model-10',
    name: 'Llama (mô hình mở)',
    provider: 'Meta',
    category: 'Đa phương thức',
    featured: false,
    description:
      'Họ mô hình mở có nhiều kích thước, có thể tải về chạy cục bộ hoặc truy cập qua các nền tảng cộng đồng.',
    freeInfo:
      'Miễn phí: Mã nguồn mở để thử nghiệm; có thể chạy miễn phí trên máy cá nhân nếu đủ cấu hình.',
    note: 'Giấy phép và quyền sử dụng khác nhau tùy phiên bản mô hình.',
    features: ['Mô hình mở', 'Chạy cục bộ', 'Nhiều kích thước'],
    accessLabel: 'Mã nguồn mở',
    url: 'https://huggingface.co/models?search=llama',
  },
];
