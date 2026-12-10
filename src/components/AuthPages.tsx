import React, { useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import type { AppRoute } from './Navbar';

interface AuthPagesProps {
  mode: 'login' | 'register';
  onNavigate: (path: AppRoute) => void;
}

export const AuthPages: React.FC<AuthPagesProps> = ({ mode, onNavigate }) => {
  const { login, register } = useAuth();

  const [identifier, setIdentifier] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(identifier, password);
      } else {
        await register(username, email, password);
      }
      onNavigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Có lỗi xảy ra.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md flex-col justify-center px-4 py-12">
      <div className="rounded-3xl border border-white/10 bg-[#0d0d16] p-6 sm:p-8 shadow-2xl">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/');
          }}
          className="inline-flex items-center gap-2 text-sm font-bold text-white"
        >
          <img
            src="/images/nawyin-avatar.svg"
            alt=""
            className="h-7 w-7 rounded-full ring-1 ring-fuchsia-500/50"
          />
          <span>AiNawyin</span>
        </a>

        <h1 className="mt-5 text-2xl font-extrabold text-white">
          {mode === 'login' ? 'Đăng nhập' : 'Đăng ký tài khoản'}
        </h1>
        <p className="mt-1.5 text-sm text-slate-400">
          {mode === 'login'
            ? 'Chào mừng bạn quay lại. Đăng nhập để dùng Chat AI, gửi ảnh, video và bình luận.'
            : 'Tạo tài khoản để dùng Chat AI (30 lượt chat & 15 lượt tạo ảnh/ngày), gửi ảnh, video và bình luận trong thư viện.'}
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {mode === 'login' ? (
            <label className="block">
              <span className="text-xs font-medium text-slate-300">Tên đăng nhập hoặc email</span>
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="nawyin_fan hoặc ban@email.com"
                className="mt-1.5 w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-fuchsia-500/60"
              />
            </label>
          ) : (
            <>
              <label className="block">
                <span className="text-xs font-medium text-slate-300">Tên đăng nhập</span>
                <input
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="vd: nawyin_fan"
                  className="mt-1.5 w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-fuchsia-500/60"
                />
              </label>
              <label className="block">
                <span className="text-xs font-medium text-slate-300">Email</span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ban@email.com"
                  className="mt-1.5 w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-fuchsia-500/60"
                />
              </label>
            </>
          )}

          <label className="block">
            <span className="text-xs font-medium text-slate-300">Mật khẩu</span>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Ít nhất 6 ký tự"
              className="mt-1.5 w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-fuchsia-500/60"
            />
          </label>

          {error && (
            <p className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-300">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-gradient-to-r from-fuchsia-500 to-purple-600 py-2.5 text-sm font-semibold text-white shadow-lg shadow-fuchsia-500/20 transition hover:opacity-95 disabled:opacity-60"
          >
            {submitting
              ? 'Đang xử lý...'
              : mode === 'login'
                ? 'Đăng nhập'
                : 'Tạo tài khoản'}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-400">
          {mode === 'login' ? (
            <>
              Chưa có tài khoản?{' '}
              <a
                href="/dang-ky"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/dang-ky');
                }}
                className="font-semibold text-fuchsia-300 hover:text-fuchsia-200"
              >
                Đăng ký ngay
              </a>
            </>
          ) : (
            <>
              Đã có tài khoản?{' '}
              <a
                href="/dang-nhap"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/dang-nhap');
                }}
                className="font-semibold text-fuchsia-300 hover:text-fuchsia-200"
              >
                Đăng nhập
              </a>
            </>
          )}
        </p>
      </div>
    </main>
  );
};
