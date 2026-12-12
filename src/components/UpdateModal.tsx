import React from 'react';
import {
  Bell,
  Clapperboard,
  Film,
  Layers,
  MessageSquare,
  Paperclip,
  ShieldCheck,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react';

interface UpdateModalProps {
  open: boolean;
  onClose: () => void;
  onGoRegister: () => void;
  onGoChatAI: () => void;
  onGoVideoAI: () => void;
}

export const UpdateModal: React.FC<UpdateModalProps> = ({
  open,
  onClose,
  onGoRegister,
  onGoChatAI,
  onGoVideoAI,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="update-20-title"
    >
      <div className="relative w-full max-w-xl rounded-2xl border border-white/15 bg-[#0e0e18] p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng thông báo cập nhật 2.0"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/5 text-slate-300 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="inline-flex items-center gap-1.5 rounded-full border border-purple-500/40 bg-purple-500/15 px-3 py-1 text-[11px] font-bold tracking-wider text-purple-300 uppercase">
          <Sparkles className="h-3 w-3" />
          <span>AINAWYIN 2.0</span>
        </div>

        <h2 id="update-20-title" className="mt-3 text-2xl font-bold tracking-tight text-white">
          Có gì mới trên AINAWYIN 2.0?
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
          Bản nâng cấp trực tiếp giữ nguyên toàn bộ tài khoản, lịch sử trò chuyện, 49 công cụ AI &amp; 10 mô hình hiện có.
        </p>

        <ul className="mt-4 space-y-3 text-xs sm:text-sm text-slate-300">
          <li className="flex items-start gap-3">
            <Paperclip className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
            <span>
              <strong className="text-white">Tạo ảnh AI đính kèm đa tệp:</strong> Tải nhiều ảnh, video và tài liệu cùng lúc, xem trước ngay và lấy nội dung làm tham chiếu tạo ảnh.
            </span>
          </li>
          <li className="flex items-start gap-3">
            <Clapperboard className="mt-0.5 h-4 w-4 shrink-0 text-fuchsia-400" />
            <span>
              <strong className="text-white">Mục mới – Tạo video AI:</strong> Tạo video 5 giây (480p) từ mô tả văn bản hoặc ảnh tham chiếu, theo dõi tiến trình xử lý, xem trước và tải về máy (5 lượt/ngày).
            </span>
          </li>
          <li className="flex items-start gap-3">
            <Layers className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <span>
              <strong className="text-white">Đa API Tạo ảnh &amp; Tự động chuyển đổi:</strong> Tích hợp thêm API tạo ảnh mới (Hugging Face FLUX, OpenRouter, DeepAI, Groq SVG), tự động chuyển dự phòng khi API chính bận hoặc hết hạn mức.
            </span>
          </li>
          <li className="flex items-start gap-3">
            <Film className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
            <span>
              <strong className="text-white">Firebase Auth &amp; Lưu lịch sử riêng theo tài khoản:</strong> Đăng nhập Email/Google, đồng bộ lịch sử Chat AI, ảnh và video lên Cloud Firestore an toàn.
            </span>
          </li>
          <li className="flex items-start gap-3">
            <Bell className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            <span>
              <strong className="text-white">Pop-up thông báo hiện đại:</strong> Thiết kế mới mượt mà cho chào mừng, tính năng mới, cảnh báo lỗi và trạng thái hoàn thành.
            </span>
          </li>
          <li className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-purple-400" />
            <span>
              <strong className="text-white">Bảo toàn toàn bộ tính năng v1:</strong> Đăng ký/đăng nhập, lịch sử chat, kiểm duyệt thư viện &amp; trang quản trị RBAC nâng cấp vẫn hoạt động nguyên vẹn.
            </span>
          </li>
        </ul>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onGoVideoAI();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-fuchsia-500 to-purple-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg shadow-fuchsia-500/25 transition hover:opacity-95"
            >
              <Clapperboard className="h-3.5 w-3.5" />
              <span>Thử Tạo video AI</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onGoChatAI();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/35 bg-cyan-500/10 px-3.5 py-2 text-xs font-medium text-cyan-200 transition hover:bg-cyan-500/20"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>Chat &amp; Tạo ảnh</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onGoRegister();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-white/10"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Đăng ký</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs font-medium text-slate-300 transition hover:text-white"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
