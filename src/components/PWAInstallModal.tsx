import React from 'react';
import { Download, Monitor, Share, Smartphone, X } from 'lucide-react';

interface PWAInstallModalProps {
  open: boolean;
  isIOS: boolean;
  isInstallable: boolean;
  onInstallClick: () => void;
  onClose: () => void;
}

export const PWAInstallModal: React.FC<PWAInstallModalProps> = ({
  open,
  isIOS,
  isInstallable,
  onInstallClick,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pwa-modal-title"
    >
      <div className="relative w-full max-w-md rounded-2xl border border-white/15 bg-[#0e0e18] p-6 shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng hướng dẫn tải app"
          className="absolute right-4 top-4 flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-white/5 text-slate-300 transition hover:bg-white/10 hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-fuchsia-500/30 bg-fuchsia-500/10 px-3 py-1 text-xs font-semibold text-fuchsia-300">
          <Download className="h-3.5 w-3.5" />
          <span>PWA · Cài đặt ứng dụng</span>
        </div>

        <h2 id="pwa-modal-title" className="text-xl font-bold text-white">
          Tải AiNawyin về thiết bị
        </h2>
        <p className="mt-1.5 text-sm text-slate-300">
          Cài đặt AiNawyin dưới dạng ứng dụng PWA để mở nhanh từ màn hình chính, chạy toàn màn hình và hỗ trợ ngoại tuyến.
        </p>

        {isInstallable ? (
          <div className="mt-5">
            <button
              type="button"
              onClick={onInstallClick}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-fuchsia-500 to-purple-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-fuchsia-500/25 transition hover:opacity-95"
            >
              <Download className="h-4 w-4" />
              <span>Cài đặt ứng dụng ngay</span>
            </button>
          </div>
        ) : (
          <div className="mt-5 space-y-3">
            {isIOS ? (
              <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 text-sm text-slate-200">
                <div className="mb-2 flex items-center gap-2 font-semibold text-white">
                  <Smartphone className="h-4 w-4 text-sky-400" />
                  <span>Trên iPhone / iPad (Safari)</span>
                </div>
                <ol className="list-decimal space-y-1.5 pl-4 text-xs text-slate-300">
                  <li>
                    Nhấn nút <span className="inline-flex items-center gap-1 font-semibold text-white"><Share className="h-3.5 w-3.5" /> Chia sẻ</span> ở thanh công cụ Safari.
                  </li>
                  <li>Cuộn xuống và chọn <strong className="text-white">Thêm vào MH chính (Add to Home Screen)</strong>.</li>
                  <li>Nhấn <strong className="text-white">Thêm</strong> để hoàn tất.</li>
                </ol>
              </div>
            ) : (
              <>
                <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 text-sm text-slate-200">
                  <div className="mb-1.5 flex items-center gap-2 font-semibold text-white">
                    <Monitor className="h-4 w-4 text-fuchsia-400" />
                    <span>Trên máy tính (Chrome / Edge)</span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-300">
                    Nhấn biểu tượng <strong className="text-white">Cài đặt ứng dụng</strong> trên thanh địa chỉ trình duyệt (hoặc mở menu <strong className="text-white">⋮</strong> → <strong className="text-white">Truyền, lưu và chia sẻ</strong> → <strong className="text-white">Cài đặt AiNawyin</strong>).
                  </p>
                </div>
                <div className="rounded-xl border border-white/10 bg-white/[0.03] p-4 text-sm text-slate-200">
                  <div className="mb-1.5 flex items-center gap-2 font-semibold text-white">
                    <Smartphone className="h-4 w-4 text-emerald-400" />
                    <span>Trên Android (Chrome)</span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-300">
                    Mở menu <strong className="text-white">⋮</strong> góc trên phải → chọn <strong className="text-white">Cài đặt ứng dụng</strong> hoặc <strong className="text-white">Thêm vào màn hình chính</strong>.
                  </p>
                </div>
              </>
            )}
          </div>
        )}

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-xs font-medium text-slate-300 transition hover:bg-white/10 hover:text-white"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
