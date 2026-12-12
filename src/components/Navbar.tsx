import React, { useState } from 'react';
import {
  Clapperboard,
  Download,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  SlidersHorizontal,
  UserPlus,
  X,
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { APP_VERSION } from '../shared/logic';

export type AppRoute =
  | '/'
  | '/chat-ai'
  | '/tao-video-ai'
  | '/models'
  | '/thu-vien-anh'
  | '/thu-vien-video'
  | '/dang-nhap'
  | '/dang-ky'
  | '/admin';

interface NavbarProps {
  currentPath: AppRoute;
  onNavigate: (path: AppRoute, hash?: string) => void;
  onOpenInstall: () => void;
  onOpenUpdate?: () => void;
  isPWAInstalled: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentPath,
  onNavigate,
  onOpenInstall,
  onOpenUpdate,
  isPWAInstalled,
}) => {
  const { user, logout, isAdmin, pendingMediaCount } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleLink = (path: AppRoute, hash?: string) => {
    setMobileOpen(false);
    onNavigate(path, hash);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-white/10 bg-[#07070c]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-2 px-3 sm:px-5">
        {/* Brand */}
        <div className="flex shrink-0 items-center gap-1.5 whitespace-nowrap">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              handleLink('/', 'top');
            }}
            className="flex items-center gap-2"
          >
            <span className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full ring-1 ring-fuchsia-500/50">
              <img
                src="/images/nawyin-avatar.svg"
                alt="AiNawyin"
                className="h-full w-full object-cover"
              />
            </span>
            <span className="text-[15px] font-bold tracking-tight text-white">AiNawyin</span>
          </a>
          <button
            type="button"
            onClick={() => (onOpenUpdate ? onOpenUpdate() : handleLink('/', 'top'))}
            title="Xem thông tin phiên bản AINAWYIN 2.0"
            className="rounded-md border border-fuchsia-500/40 bg-fuchsia-500/20 px-1.5 py-0.5 text-[10px] font-bold text-fuchsia-300 transition hover:bg-fuchsia-500/30"
          >
            {APP_VERSION}
          </button>
        </div>

        {/* Primary Navigation */}
        <nav
          aria-label="Điều hướng chính"
          className="hidden lg:flex items-center gap-1.5 xl:gap-2.5 text-[12px] font-medium text-slate-300"
        >
          <a
            href="/#ai-tao-video"
            onClick={(e) => {
              e.preventDefault();
              handleLink('/', 'ai-tao-video');
            }}
            className="whitespace-nowrap shrink-0 transition-colors hover:text-white"
          >
            Tạo video
          </a>
          <a
            href="/#ai-tao-code"
            onClick={(e) => {
              e.preventDefault();
              handleLink('/', 'ai-tao-code');
            }}
            className="whitespace-nowrap shrink-0 transition-colors hover:text-white"
          >
            Tạo code
          </a>
          <a
            href="/#ai-tao-hinh-anh"
            onClick={(e) => {
              e.preventDefault();
              handleLink('/', 'ai-tao-hinh-anh');
            }}
            className="whitespace-nowrap shrink-0 transition-colors hover:text-white"
          >
            Tạo hình ảnh
          </a>
          <a
            href="/#ai-tao-nhac"
            onClick={(e) => {
              e.preventDefault();
              handleLink('/', 'ai-tao-nhac');
            }}
            className="whitespace-nowrap shrink-0 transition-colors hover:text-white"
          >
            Tạo nhạc
          </a>
          <a
            href="/chat-ai"
            onClick={(e) => {
              e.preventDefault();
              handleLink('/chat-ai');
            }}
            className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg px-2 py-1 transition-colors ${
              currentPath === '/chat-ai'
                ? 'bg-fuchsia-500/20 text-fuchsia-300'
                : 'text-fuchsia-300 hover:bg-fuchsia-500/10 hover:text-fuchsia-200'
            }`}
          >
            <MessageSquare className="h-3.5 w-3.5" />
            <span>Chat AI</span>
          </a>
          <a
            href="/tao-video-ai"
            onClick={(e) => {
              e.preventDefault();
              handleLink('/tao-video-ai');
            }}
            className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg border px-2 py-1 transition-colors ${
              currentPath === '/tao-video-ai'
                ? 'border-purple-500/50 bg-purple-500/25 text-white'
                : 'border-purple-500/30 bg-purple-500/10 text-purple-200 hover:bg-purple-500/20 hover:text-white'
            }`}
          >
            <Clapperboard className="h-3.5 w-3.5" />
            <span>Tạo video AI</span>
          </a>
          <a
            href="/models"
            onClick={(e) => {
              e.preventDefault();
              handleLink('/models');
            }}
            className={`whitespace-nowrap shrink-0 transition-colors ${
              currentPath === '/models' ? 'text-white' : 'hover:text-white'
            }`}
          >
            Mô hình AI
          </a>
          <a
            href="/#meo-hay"
            onClick={(e) => {
              e.preventDefault();
              handleLink('/', 'meo-hay');
            }}
            className="whitespace-nowrap shrink-0 transition-colors hover:text-white"
          >
            Mẹo hay
          </a>
          <a
            href="/thu-vien-anh"
            onClick={(e) => {
              e.preventDefault();
              handleLink('/thu-vien-anh');
            }}
            className={`whitespace-nowrap shrink-0 transition-colors ${
              currentPath === '/thu-vien-anh'
                ? 'text-cyan-300'
                : 'text-cyan-400 hover:text-cyan-300'
            }`}
          >
            Thư viện ảnh
          </a>
          <a
            href="/thu-vien-video"
            onClick={(e) => {
              e.preventDefault();
              handleLink('/thu-vien-video');
            }}
            className={`whitespace-nowrap shrink-0 transition-colors ${
              currentPath === '/thu-vien-video'
                ? 'text-cyan-300'
                : 'text-cyan-400 hover:text-cyan-300'
            }`}
          >
            Thư viện video
          </a>
        </nav>

        {/* Right Actions */}
        <div className="flex shrink-0 items-center gap-1.5">
          {!isPWAInstalled && (
            <button
              type="button"
              onClick={onOpenInstall}
              title="Tải xuống ứng dụng AiNawyin (PWA)"
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-sky-500/35 bg-sky-500/10 px-2.5 py-1.5 text-xs font-semibold text-sky-300 transition hover:bg-sky-500/20 hover:text-sky-200"
            >
              <Download className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Tải xuống</span>
            </button>
          )}

          <div className="hidden md:flex items-center gap-1.5">
            {user ? (
              <div className="flex items-center gap-1.5">
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-white">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  <span className="max-w-[96px] truncate">{user.username}</span>
                </span>
                <button
                  type="button"
                  onClick={() => void logout()}
                  title="Đăng xuất"
                  className="inline-flex items-center gap-1 whitespace-nowrap rounded-xl border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:bg-white/10 hover:text-white"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Thoát</span>
                </button>
              </div>
            ) : (
              <>
                <a
                  href="/dang-nhap"
                  onClick={(e) => {
                    e.preventDefault();
                    handleLink('/dang-nhap');
                  }}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-white/15 bg-white/[0.04] px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-white/10 hover:text-white"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  <span>Đăng nhập</span>
                </a>
                <a
                  href="/dang-ky"
                  onClick={(e) => {
                    e.preventDefault();
                    handleLink('/dang-ky');
                  }}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl bg-gradient-to-r from-fuchsia-500 to-purple-600 px-2.5 py-1.5 text-xs font-semibold text-white shadow-md shadow-fuchsia-500/20 transition hover:opacity-95"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>Đăng ký</span>
                </a>
              </>
            )}

            <a
              href="/admin"
              aria-label="Mở trang quản trị"
              onClick={(e) => {
                e.preventDefault();
                handleLink('/admin');
              }}
              className={`relative inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition ${
                isAdmin
                  ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                  : 'border-purple-500/30 bg-purple-500/10 text-purple-200 hover:bg-purple-500/20'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Quản trị</span>
              {pendingMediaCount > 0 && (
                <span className="ml-0.5 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-black tabular-nums">
                  {pendingMediaCount}
                </span>
              )}
            </a>

            <a
              href="/#chu-so-huu"
              aria-label="Chủ sở hữu trang web: nawyin"
              onClick={(e) => {
                e.preventDefault();
                handleLink('/', 'chu-so-huu');
              }}
              className="hidden 2xl:inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-full border border-white/15 bg-white/[0.04] py-1 pl-1 pr-2.5 text-xs font-medium text-slate-200 transition hover:bg-white/10"
            >
              <img
                src="/images/nawyin-avatar.svg"
                alt=""
                className="h-5 w-5 rounded-full object-cover"
              />
              <span>nawyin</span>
            </a>
          </div>

          {/* Mobile Menu Toggle */}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Mở menu điều hướng"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-200 lg:hidden"
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-white/10 bg-[#0b0b14] px-4 py-4 lg:hidden">
          <div className="grid grid-cols-2 gap-2 text-sm">
            <button
              type="button"
              onClick={() => handleLink('/', 'ai-tao-video')}
              className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2.5 text-left text-slate-200"
            >
              Tạo video
            </button>
            <button
              type="button"
              onClick={() => handleLink('/', 'ai-tao-code')}
              className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2.5 text-left text-slate-200"
            >
              Tạo code
            </button>
            <button
              type="button"
              onClick={() => handleLink('/', 'ai-tao-hinh-anh')}
              className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2.5 text-left text-slate-200"
            >
              Tạo hình ảnh
            </button>
            <button
              type="button"
              onClick={() => handleLink('/', 'ai-tao-nhac')}
              className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2.5 text-left text-slate-200"
            >
              Tạo nhạc
            </button>
            <button
              type="button"
              onClick={() => handleLink('/chat-ai')}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-fuchsia-500/40 bg-fuchsia-500/15 px-3 py-2.5 font-semibold text-fuchsia-200"
            >
              <MessageSquare className="h-4 w-4" />
              <span>Chat AI</span>
            </button>
            <button
              type="button"
              onClick={() => handleLink('/tao-video-ai')}
              className="flex items-center justify-center gap-1.5 rounded-lg border border-purple-500/40 bg-purple-500/20 px-3 py-2.5 font-semibold text-purple-100"
            >
              <Clapperboard className="h-4 w-4" />
              <span>Tạo video AI</span>
            </button>
            <button
              type="button"
              onClick={() => handleLink('/models')}
              className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2.5 text-left text-slate-200"
            >
              Mô hình AI
            </button>
            <button
              type="button"
              onClick={() => handleLink('/', 'meo-hay')}
              className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2.5 text-left text-slate-200"
            >
              Mẹo hay
            </button>
            <button
              type="button"
              onClick={() => handleLink('/thu-vien-anh')}
              className="rounded-lg border border-cyan-500/25 bg-cyan-500/10 px-3 py-2.5 text-left text-cyan-200"
            >
              Thư viện ảnh
            </button>
            <button
              type="button"
              onClick={() => handleLink('/thu-vien-video')}
              className="rounded-lg border border-cyan-500/25 bg-cyan-500/10 px-3 py-2.5 text-left text-cyan-200"
            >
              Thư viện video
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
            {user ? (
              <>
                <span className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs text-white">
                  {user.username}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    void logout();
                  }}
                  className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs text-slate-300"
                >
                  Đăng xuất
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleLink('/dang-nhap')}
                  className="rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-xs text-white"
                >
                  Đăng nhập
                </button>
                <button
                  type="button"
                  onClick={() => handleLink('/dang-ky')}
                  className="rounded-lg bg-gradient-to-r from-fuchsia-500 to-purple-600 px-3 py-2 text-xs font-semibold text-white"
                >
                  Đăng ký
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => handleLink('/admin')}
              className="rounded-lg border border-purple-500/35 bg-purple-500/10 px-3 py-2 text-xs text-purple-200"
            >
              Quản trị {pendingMediaCount > 0 ? `(${pendingMediaCount})` : ''}
            </button>
            {!isPWAInstalled && (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onOpenInstall();
                }}
                className="ml-auto inline-flex items-center gap-1 rounded-lg border border-sky-500/35 bg-sky-500/15 px-3 py-2 text-xs font-semibold text-sky-200"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Tải app</span>
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
