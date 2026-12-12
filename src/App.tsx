import { useCallback, useEffect, useRef, useState } from 'react';
import { Wrench } from 'lucide-react';
import { AuthProvider, useAuth } from './hooks/useAuth';
import { usePWAInstall } from './hooks/usePWAInstall';
import {
  loadSystemNoticesFromFirestore,
  markUpdateSeenInFirestore,
} from './lib/firestoreService';
import { INITIAL_MODELS, INITIAL_TOOLS } from './shared/catalogData';
import type { AIModelItem, SystemNoticeConfig, ToolItem } from './shared/types';
import { apiFetch } from './utils/api';
import { AdminPage } from './components/AdminPage';
import { AuthPages } from './components/AuthPages';
import { ChatAIPage } from './components/ChatAIPage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GalleryPage } from './components/GalleryPage';
import { HomePage } from './components/HomePage';
import { ModelsPage } from './components/ModelsPage';
import { Navbar, type AppRoute } from './components/Navbar';
import { PWAInstallModal } from './components/PWAInstallModal';
import { ToastProvider, useToast } from './components/ToastContext';
import { UpdateModal } from './components/UpdateModal';
import { VideoAIPage } from './components/VideoAIPage';

const VALID_ROUTES: AppRoute[] = [
  '/',
  '/chat-ai',
  '/tao-video-ai',
  '/models',
  '/thu-vien-anh',
  '/thu-vien-video',
  '/dang-nhap',
  '/dang-ky',
  '/admin',
];

function normalizeRoute(pathname: string): AppRoute {
  if (VALID_ROUTES.includes(pathname as AppRoute)) {
    return pathname as AppRoute;
  }
  return '/';
}

const UPDATE_DISMISSED_KEY = 'ainawyin_update_20_seen';
const FEATURE_TOAST_SESSION_KEY = 'ainawyin_toast_20_shown';

interface AppShellProps {
  currentPath: AppRoute;
  navigate: (path: AppRoute, hash?: string) => void;
}

function AppShell({ currentPath, navigate }: AppShellProps) {
  const { user, firebaseUser, likedToolIds, setLikedToolIds } = useAuth();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const { notify } = useToast();

  const [tools, setTools] = useState<ToolItem[]>(INITIAL_TOOLS);
  const [models, setModels] = useState<AIModelItem[]>(INITIAL_MODELS);
  const [systemNotices, setSystemNotices] = useState<SystemNoticeConfig | null>(null);
  const [showUpdatePopup, setShowUpdatePopup] = useState<boolean>(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') return false;
    try {
      return localStorage.getItem(UPDATE_DISMISSED_KEY) !== '1';
    } catch {
      return true;
    }
  });
  const [showInstallModal, setShowInstallModal] = useState(false);
  const toastFiredRef = useRef(false);

  const loadCatalog = useCallback(async () => {
    try {
      const data = await apiFetch<{ tools: ToolItem[]; models: AIModelItem[] }>('/api/tools');
      if (Array.isArray(data.tools) && data.tools.length > 0) {
        setTools(data.tools);
      }
      if (Array.isArray(data.models) && data.models.length > 0) {
        setModels(data.models);
      }
    } catch {
      // Keep bundled fallback catalog
    }
  }, []);

  const loadNotices = useCallback(async () => {
    try {
      const [apiRes, fsRes] = await Promise.all([
        apiFetch<{ notices?: SystemNoticeConfig }>('/api/system/notices').catch(() => ({
          notices: undefined,
        })),
        loadSystemNoticesFromFirestore().catch(() => null),
      ]);
      const notice = apiRes.notices || fsRes;
      if (notice) {
        setSystemNotices(notice);
      }
    } catch {
      // non-fatal
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
    void loadNotices();
  }, [loadCatalog, loadNotices]);

  useEffect(() => {
    if (toastFiredRef.current) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') return;
    try {
      if (sessionStorage.getItem(FEATURE_TOAST_SESSION_KEY) === '1') return;
      sessionStorage.setItem(FEATURE_TOAST_SESSION_KEY, '1');
    } catch {
      // ignore
    }
    toastFiredRef.current = true;
    const timer = window.setTimeout(() => {
      notify({
        kind: 'feature',
        title: 'Tính năng mới 2.0 đã kích hoạt',
        message:
          'Bạn có thể đính kèm ảnh/video/tài liệu khi tạo ảnh hoặc thử ngay mục Tạo video AI.',
        actionLabel: 'Mở Tạo video AI',
        actionRoute: '/tao-video-ai',
        durationMs: 7000,
      });
    }, 600);
    return () => window.clearTimeout(timer);
  }, [notify]);

  const closeUpdateModal = () => {
    setShowUpdatePopup(false);
    try {
      localStorage.setItem(UPDATE_DISMISSED_KEY, '1');
    } catch {
      // ignore
    }
    if (firebaseUser?.emailVerified) {
      void markUpdateSeenInFirestore(firebaseUser.uid).catch(() => {});
    }
  };

  const handleOpenInstall = async () => {
    if (isInstallable) {
      const res = await install();
      if (res === 'accepted') return;
    }
    setShowInstallModal(true);
  };

  const handleToggleLike = async (toolId: string) => {
    const currentlyLiked = likedToolIds.includes(toolId);
    const nextLiked = !currentlyLiked;
    const optimistic = nextLiked
      ? [...likedToolIds, toolId]
      : likedToolIds.filter((id) => id !== toolId);
    setLikedToolIds(optimistic);

    try {
      const res = await apiFetch<{ liked: boolean; likedToolIds?: string[] }>(
        `/api/tools/${toolId}/like`,
        {
          method: 'POST',
          body: JSON.stringify({ liked: nextLiked }),
        }
      );
      if (user && Array.isArray(res.likedToolIds)) {
        setLikedToolIds(res.likedToolIds);
      }
    } catch {
      // keep local state
    }
  };

  const handleTrackVisit = (toolId: string) => {
    setTools((prev) =>
      prev.map((t) => (t.id === toolId ? { ...t, visits: (t.visits ?? 0) + 1 } : t))
    );
    void apiFetch(`/api/tools/${toolId}/visit`, { method: 'POST' }).catch(() => {});
  };

  return (
    <div className="min-h-screen bg-[#07070c] bg-ainawyin-grid text-white">
      <Navbar
        currentPath={currentPath}
        onNavigate={navigate}
        onOpenInstall={() => void handleOpenInstall()}
        onOpenUpdate={() => setShowUpdatePopup(true)}
        isPWAInstalled={isInstalled}
      />

      {systemNotices?.maintenanceMode && (
        <div
          role="status"
          className="border-b border-amber-500/35 bg-amber-500/15 px-4 py-2 text-center text-xs font-medium text-amber-200"
        >
          <span className="inline-flex items-center gap-1.5">
            <Wrench className="h-3.5 w-3.5 text-amber-300" />
            <span>
              {systemNotices.maintenanceMessage ||
                'Hệ thống đang trong quá trình bảo trì nâng cấp định kỳ.'}
            </span>
          </span>
        </div>
      )}

      {currentPath === '/' && (
        <HomePage
          tools={tools}
          likedIds={likedToolIds}
          onToggleLike={(id) => void handleToggleLike(id)}
          onTrackVisit={handleTrackVisit}
          onNavigate={navigate}
        />
      )}

      {currentPath === '/chat-ai' && <ChatAIPage onNavigate={navigate} />}

      {currentPath === '/tao-video-ai' && <VideoAIPage onNavigate={navigate} />}

      {currentPath === '/models' && <ModelsPage models={models} onNavigate={navigate} />}

      {currentPath === '/thu-vien-anh' && <GalleryPage type="image" onNavigate={navigate} />}

      {currentPath === '/thu-vien-video' && <GalleryPage type="video" onNavigate={navigate} />}

      {currentPath === '/dang-nhap' && <AuthPages mode="login" onNavigate={navigate} />}

      {currentPath === '/dang-ky' && <AuthPages mode="register" onNavigate={navigate} />}

      {currentPath === '/admin' && (
        <AdminPage
          onNavigate={navigate}
          onCatalogUpdated={loadCatalog}
          onNoticesUpdated={loadNotices}
        />
      )}

      <UpdateModal
        open={showUpdatePopup}
        onClose={closeUpdateModal}
        onGoRegister={() => navigate('/dang-ky')}
        onGoChatAI={() => navigate('/chat-ai')}
        onGoVideoAI={() => navigate('/tao-video-ai')}
      />

      <PWAInstallModal
        open={showInstallModal}
        isIOS={isIOS}
        isInstallable={isInstallable}
        onInstallClick={() => void install()}
        onClose={() => setShowInstallModal(false)}
      />
    </div>
  );
}

export default function App() {
  const [currentPath, setCurrentPath] = useState<AppRoute>(() =>
    normalizeRoute(window.location.pathname)
  );

  useEffect(() => {
    const onPopState = () => {
      setCurrentPath(normalizeRoute(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((path: AppRoute, hash?: string) => {
    const targetUrl = hash ? `${path}#${hash}` : path;
    if (window.location.pathname + window.location.hash !== targetUrl) {
      window.history.pushState({}, '', targetUrl);
    }
    setCurrentPath(path);

    if (hash) {
      setTimeout(() => {
        if (hash === 'top') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth' });
        }
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  return (
    <ErrorBoundary>
      <AuthProvider>
        <ToastProvider onNavigate={navigate}>
          <AppShell currentPath={currentPath} navigate={navigate} />
        </ToastProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
