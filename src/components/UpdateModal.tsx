import React from 'react';
import { Download, Image as ImageIcon, MessageSquare, ShieldCheck, UserPlus, Video, X } from 'lucide-react';

interface UpdateModalProps {
  open: boolean;
  onClose: () => void;
  onGoRegister: () => void;
  onGoChatAI: () => void;
  onGoGallery: () => void;
}

export const UpdateModal: React.FC<UpdateModalProps> = ({
  open,
  onClose,
  onGoRegister,
  onGoChatAI,
  onGoGallery,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="update-15-title"
    >
      <div className="relative w-full max-w-lg rounded-2xl border border-white/15 bg-[#0e0e18] p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng thông báo cập nhật 1.5"
          className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/5 text-slate-300 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="inline-flex items-center rounded-full border border-purple-500/40 bg-purple-500/15 px-3 py-1 text-[11px] font-bold tracking-wider text-purple-300 uppercase">
          UPDATE 1.5
        </div>

        <h2 id="update-15-title" className="mt-3 text-2xl font-bold tracking-tight text-white">
          Có gì mới trên AiNawyin 1.5?
        </h2>

        <ul className="mt-4 space-y-3 text-sm text-slate-300">
          <li className="flex items-start gap-3">
            <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-fuchsia-400" />
            <span>
              <strong className="text-white">Chat AI &amp; Tạo ảnh AI miễn phí:</strong> Trò chuyện tiếng Việt (đính kèm ảnh, video, tệp) và tạo ảnh riêng biệt trong mục <strong className="text-white">Chat AI</strong> (30 lượt chat &amp; 15 lượt tạo ảnh/ngày cho tài khoản đã đăng nhập).
            </span>
          </li>
          <li className="flex items-start gap-3">
            <Download className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
            <span>
              <strong className="text-white">Tải ứng dụng dạng PWA:</strong> Nhấn nút <strong className="text-white">Tải xuống</strong> trên thanh menu để cài AiNawyin về điện thoại hoặc máy tính.
            </span>
          </li>
          <li className="flex items-start gap-3">
            <ImageIcon className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
            <span>
              <strong className="text-white">Thư viện ảnh &amp; video cộng đồng:</strong> Gửi ảnh, video lên thư viện — không giới hạn dung lượng, kèm bình luận và tải về máy.
            </span>
          </li>
          <li className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <span>
              <strong className="text-white">Kiểm duyệt bởi quản trị viên:</strong> Ảnh và video do người dùng gửi lên sẽ chờ chủ web (quản trị viên) phê duyệt trước khi hiển thị công khai.
            </span>
          </li>
          <li className="flex items-start gap-3">
            <Video className="mt-0.5 h-4 w-4 shrink-0 text-purple-400" />
            <span>
              <strong className="text-white">Giữ nguyên 49 công cụ AI &amp; 10 mô hình:</strong> Đầy đủ bộ lọc, lượt thích, ghi chú gói miễn phí và mẹo sử dụng.
            </span>
          </li>
        </ul>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onGoChatAI();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-fuchsia-500 to-purple-600 px-3.5 py-2 text-xs font-semibold text-white shadow-lg shadow-fuchsia-500/25 transition hover:opacity-95"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              <span>Thử Chat AI</span>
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
              <span>Đăng ký tài khoản</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onGoGallery();
              }}
              className="inline-flex items-center rounded-xl border border-white/15 bg-white/5 px-3.5 py-2 text-xs font-medium text-slate-200 transition hover:bg-white/10"
            >
              Xem thư viện
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-2.5 py-2 text-xs font-medium text-slate-400 transition hover:text-white"
          >
            Để sau
          </button>
        </div>
      </div>
    </div>
  );
};
