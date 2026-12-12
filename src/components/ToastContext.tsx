import React, { createContext, useCallback, useContext, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Rocket,
  Sparkles,
  Wrench,
  X,
  XCircle,
} from 'lucide-react';
import type { AppRoute } from './Navbar';

export type ToastKind =
  | 'welcome'
  | 'update'
  | 'feature'
  | 'success'
  | 'error'
  | 'warning'
  | 'maintenance';

export interface ToastItem {
  id: string;
  kind: ToastKind;
  title: string;
  message: string;
  actionLabel?: string;
  actionRoute?: AppRoute;
  durationMs?: number;
}

interface ToastContextValue {
  notify: (toast: Omit<ToastItem, 'id'>) => void;
  dismiss: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export const ToastProvider: React.FC<{
  children: React.ReactNode;
  onNavigate?: (path: AppRoute) => void;
}> = ({ children, onNavigate }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (incoming: Omit<ToastItem, 'id'>) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => {
        // Avoid spamming exact duplicate notifications
        if (prev.some((t) => t.title === incoming.title && t.message === incoming.message)) {
          return prev;
        }
        return [...prev.slice(-2), { ...incoming, id }];
      });

      const ms = incoming.durationMs ?? 5500;
      if (ms > 0) {
        setTimeout(() => {
          setToasts((prev) => prev.filter((t) => t.id !== id));
        }, ms);
      }
    },
    []
  );

  const renderIcon = (kind: ToastKind) => {
    switch (kind) {
      case 'welcome':
      case 'feature':
        return <Rocket className="h-4 w-4 text-cyan-300" />;
      case 'update':
        return <Sparkles className="h-4 w-4 text-fuchsia-300" />;
      case 'success':
        return <CheckCircle2 className="h-4 w-4 text-emerald-300" />;
      case 'error':
        return <XCircle className="h-4 w-4 text-rose-300" />;
      case 'warning':
        return <AlertTriangle className="h-4 w-4 text-amber-300" />;
      case 'maintenance':
        return <Wrench className="h-4 w-4 text-orange-300" />;
      default:
        return <Info className="h-4 w-4 text-sky-300" />;
    }
  };

  const getKindMeta = (kind: ToastKind) => {
    switch (kind) {
      case 'feature':
      case 'welcome':
        return {
          badge: kind === 'welcome' ? 'CHÀO MỪNG' : 'TÍNH NĂNG MỚI',
          border: 'border-cyan-500/35 bg-[#091522]/95',
          iconBg: 'bg-cyan-500/15 border-cyan-500/30',
          badgeColor: 'text-cyan-300',
        };
      case 'update':
        return {
          badge: 'CẬP NHẬT 2.0',
          border: 'border-fuchsia-500/35 bg-[#120b1e]/95',
          iconBg: 'bg-fuchsia-500/15 border-fuchsia-500/30',
          badgeColor: 'text-fuchsia-300',
        };
      case 'success':
        return {
          badge: 'THÀNH CÔNG',
          border: 'border-emerald-500/35 bg-[#081713]/95',
          iconBg: 'bg-emerald-500/15 border-emerald-500/30',
          badgeColor: 'text-emerald-300',
        };
      case 'error':
        return {
          badge: 'CẢNH BÁO LỖI',
          border: 'border-rose-500/40 bg-[#1a0b11]/95',
          iconBg: 'bg-rose-500/15 border-rose-500/30',
          badgeColor: 'text-rose-300',
        };
      case 'warning':
      case 'maintenance':
        return {
          badge: kind === 'maintenance' ? 'BẢO TRÌ HỆ THỐNG' : 'LƯU Ý HẠN MỨC',
          border: 'border-amber-500/40 bg-[#191309]/95',
          iconBg: 'bg-amber-500/15 border-amber-500/30',
          badgeColor: 'text-amber-300',
        };
    }
  };

  return (
    <ToastContext.Provider value={{ notify, dismiss }}>
      {children}
      {/* Bottom-right non-intrusive system notification stack */}
      <div
        aria-live="polite"
        aria-label="Thông báo hệ thống"
        className="pointer-events-none fixed bottom-4 right-4 z-50 flex w-[min(370px,calc(100vw-2rem))] flex-col gap-2.5"
      >
        {toasts.map((toast) => {
          const meta = getKindMeta(toast.kind);
          return (
            <div
              key={toast.id}
              data-testid={`toast-${toast.kind}`}
              className={`pointer-events-auto relative rounded-2xl border p-3.5 shadow-2xl backdrop-blur-xl transition ${meta.border}`}
            >
              <button
                type="button"
                aria-label="Đóng thông báo"
                onClick={() => dismiss(toast.id)}
                className="absolute right-2.5 top-2.5 rounded-lg p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>

              <div className="flex items-start gap-3 pr-5">
                <div
                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border ${meta.iconBg}`}
                >
                  {renderIcon(toast.kind)}
                </div>
                <div className="min-w-0 flex-1">
                  <p className={`text-[10px] font-bold tracking-wider uppercase ${meta.badgeColor}`}>
                    {meta.badge}
                  </p>
                  <p className="mt-0.5 text-xs font-bold text-white">{toast.title}</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
                    {toast.message}
                  </p>
                  {toast.actionLabel && toast.actionRoute && onNavigate && (
                    <button
                      type="button"
                      onClick={() => {
                        dismiss(toast.id);
                        onNavigate(toast.actionRoute!);
                      }}
                      className="mt-2.5 inline-flex items-center rounded-lg border border-white/15 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-white/15"
                    >
                      {toast.actionLabel}
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}
