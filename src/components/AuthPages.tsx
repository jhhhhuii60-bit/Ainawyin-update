import React, { useState } from 'react';
import { KeyRound, Mail, ShieldCheck } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import type { AppRoute } from './Navbar';
import { useToast } from './ToastContext';
import { DAILY_CHAT_LIMIT, DAILY_IMAGE_LIMIT, DAILY_VIDEO_LIMIT } from '../shared/logic';

interface AuthPagesProps {
  mode: 'login' | 'register';
  onNavigate: (path: AppRoute) => void;
}

export const AuthPages: React.FC<AuthPagesProps> = ({ mode, onNavigate }) => {
  const { login, register, loginWithGoogle, sendPasswordReset } = useAuth();
  const { notify } = useToast();

  const [viewMode, setViewMode] = useState<'auth' | 'reset'>('auth');
  const [identifier, setIdentifier] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [resetEmail, setResetEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login(identifier, password);
        notify({
          kind: 'welcome',
          title: 'Đăng nhập thành công!',
          message: 'Chào mừng bạn quay lại AINAWYIN 2.0. Dữ liệu và hạn mức đã sẵn sàng.',
        });
      } else {
        const res = await register(username, email, password);
        notify({
          kind: 'welcome',
          title: 'Tạo tài khoản AINAWYIN 2.0 thành công!',
          message: res.verificationSent
            ? 'Chúng tôi đã gửi email xác minh. Hãy kiểm tra hộp thư để bật đồng bộ Cloud Firestore.'
            : 'Tài khoản của bạn đã sẵn sàng sử dụng Chat AI, Tạo ảnh AI và Tạo video AI.',
        });
      }
      onNavigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Có lỗi xảy ra.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await loginWithGoogle();
      notify({
        kind: 'welcome',
        title: 'Đăng nhập Google thành công!',
        message: 'Lịch sử Chat AI, Ảnh AI & Video AI của bạn đang được đồng bộ qua Cloud Firestore.',
      });
      onNavigate('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể đăng nhập bằng Google.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    setSubmitting(true);
    try {
      await sendPasswordReset(resetEmail);
      setInfoMsg(
        'Đã gửi liên kết đặt lại mật khẩu tới email của bạn. Vui lòng kiểm tra hộp thư đến hoặc thư rác.'
      );
      notify({
        kind: 'success',
        title: 'Đã gửi email đặt lại mật khẩu',
        message: `Hãy kiểm tra hộp thư ${resetEmail.trim()} để tạo mật khẩu mới.`,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể gửi email đặt lại mật khẩu.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-md flex-col justify-center px-4 py-10">
      <div className="rounded-3xl border border-white/10 bg-[#0d0d16] p-6 shadow-2xl sm:p-8">
        <div className="flex items-center justify-between">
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
            <span className="rounded-md bg-fuchsia-500/20 px-1.5 py-0.5 text-[10px] font-bold text-fuchsia-300">
              2.0
            </span>
          </a>

          <span className="inline-flex items-center gap-1 text-[11px] text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Firebase Auth</span>
          </span>
        </div>

        {viewMode === 'reset' ? (
          <>
            <h1 className="mt-5 text-2xl font-extrabold text-white">Đặt lại mật khẩu</h1>
            <p className="mt-1.5 text-sm text-slate-400">
              Nhập email tài khoản của bạn để nhận liên kết đặt lại mật khẩu qua Firebase Authentication.
            </p>

            <form onSubmit={handleResetSubmit} className="mt-6 space-y-4">
              <label className="block">
                <span className="text-xs font-medium text-slate-300">Email tài khoản</span>
                <div className="relative mt-1.5">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="email"
                    required
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    placeholder="ban@email.com"
                    className="w-full rounded-xl border border-white/10 bg-black/50 py-2.5 pl-10 pr-3.5 text-sm text-white placeholder-slate-500 outline-none focus:border-fuchsia-500/60"
                  />
                </div>
              </label>

              {error && (
                <p className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-300">
                  {error}
                </p>
              )}
              {infoMsg && (
                <p className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-300">
                  {infoMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-xl bg-gradient-to-r from-fuchsia-500 to-purple-600 py-2.5 text-sm font-semibold text-white shadow-lg shadow-fuchsia-500/20 transition hover:opacity-95 disabled:opacity-60"
              >
                {submitting ? 'Đang gửi email...' : 'Gửi email đặt lại mật khẩu'}
              </button>
            </form>

            <button
              type="button"
              onClick={() => {
                setViewMode('auth');
                setError(null);
                setInfoMsg(null);
              }}
              className="mt-5 w-full text-center text-xs font-semibold text-fuchsia-300 hover:text-fuchsia-200"
            >
              ← Quay lại đăng nhập
            </button>
          </>
        ) : (
          <>
            <h1 className="mt-5 text-2xl font-extrabold text-white">
              {mode === 'login' ? 'Đăng nhập' : 'Đăng ký tài khoản'}
            </h1>
            <p className="mt-1.5 text-sm text-slate-400">
              {mode === 'login'
                ? `Đăng nhập để dùng Chat AI, Tạo ảnh AI, Tạo video AI (${DAILY_VIDEO_LIMIT} lượt/ngày) và đồng bộ lịch sử trên Cloud Firestore.`
                : `Tạo tài khoản miễn phí: ${DAILY_CHAT_LIMIT} lượt Chat AI, ${DAILY_IMAGE_LIMIT} lượt Tạo ảnh AI & ${DAILY_VIDEO_LIMIT} lượt Tạo video AI mỗi ngày.`}
            </p>

            {/* Google Quick Sign-In */}
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handleGoogleSignIn()}
              data-testid="google-signin-btn"
              className="mt-5 flex w-full items-center justify-center gap-2.5 rounded-xl border border-white/15 bg-white/[0.06] py-2.5 text-sm font-semibold text-white transition hover:bg-white/10 disabled:opacity-60"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              <span>Tiếp tục với Google</span>
            </button>

            <div className="my-5 flex items-center gap-3 text-[11px] text-slate-500">
              <div className="h-px flex-1 bg-white/10" />
              <span>hoặc dùng Email &amp; Mật khẩu</span>
              <div className="h-px flex-1 bg-white/10" />
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'login' ? (
                <label className="block">
                  <span className="text-xs font-medium text-slate-300">
                    Email hoặc tên đăng nhập
                  </span>
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="ban@email.com hoặc nawyin_fan"
                    className="mt-1.5 w-full rounded-xl border border-white/10 bg-black/50 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-fuchsia-500/60"
                  />
                </label>
              ) : (
                <>
                  <label className="block">
                    <span className="text-xs font-medium text-slate-300">Tên hiển thị</span>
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
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-300">Mật khẩu</span>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => {
                        setViewMode('reset');
                        setError(null);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-fuchsia-300 hover:text-fuchsia-200"
                    >
                      <KeyRound className="h-3 w-3" />
                      <span>Quên mật khẩu?</span>
                    </button>
                  )}
                </div>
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
          </>
        )}
      </div>
    </main>
  );
};
