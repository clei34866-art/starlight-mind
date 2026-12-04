import { Suspense, lazy, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import type { Manifest } from '@starlight/schema';
import { SearchModal } from './components/SearchModal';
import { dataProvider } from './data/provider';
import { CoverPage } from './pages/CoverPage';
import { GraphPage } from './pages/GraphPage';
import { SeaHeroPage } from './pages/SeaHeroPage';
import { SkyHeroPage } from './pages/SkyHeroPage';
import { useUserStore } from './store/useUserStore';
import { ToastHost } from './ui';

const UniversePage = lazy(() =>
  import('./pages/UniversePage').then((m) => ({ default: m.UniversePage })),
);
const LabPage = lazy(() =>
  import('./pages/LabPage').then((m) => ({ default: m.LabPage })),
);
const DesignSystemPage = lazy(() =>
  import('./pages/DesignSystemPage').then((m) => ({ default: m.DesignSystemPage })),
);

function RouteLoadingFallback() {
  return (
    <div className="flex h-screen w-screen items-center justify-center bg-[#040812] text-sm text-[#b9c3d4]">
      正在载入星海视界…
    </div>
  );
}

export function App() {
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const theme = useUserStore((s) => s.theme);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    document.documentElement.classList.toggle('dark', theme !== 'paper');
  }, [theme]);

  useEffect(() => {
    void dataProvider.getManifest().then(setManifest);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    const onCustomOpen = () => setSearchOpen(true);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('starlight:open-search', onCustomOpen);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('starlight:open-search', onCustomOpen);
    };
  }, []);

  const openSearch = () => setSearchOpen(true);

  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <Suspense fallback={<RouteLoadingFallback />}>
        <Routes>
          <Route path="/" element={<CoverPage manifest={manifest} onOpenSearch={openSearch} />} />
          <Route path="/design-system" element={<DesignSystemPage />} />
          <Route path="/universe" element={<UniversePage manifest={manifest} onOpenSearch={openSearch} />} />
          <Route path="/lab" element={<LabPage manifest={manifest} onOpenSearch={openSearch} />} />

          <Route path="/sky" element={<Navigate to="/sky/existentialism" replace />} />
          <Route path="/sky/:ismId" element={<SkyHeroPage manifest={manifest} onOpenSearch={openSearch} />} />
          <Route path="/sky/:ismId/graph" element={<GraphPage world="sky" manifest={manifest} />} />
          <Route path="/sky/:ismId/node/:slug" element={<GraphPage world="sky" manifest={manifest} />} />

          <Route path="/sea" element={<Navigate to="/sea/psychoanalysis" replace />} />
          <Route path="/sea/:ismId" element={<SeaHeroPage manifest={manifest} onOpenSearch={openSearch} />} />
          <Route path="/sea/:ismId/graph" element={<GraphPage world="sea" manifest={manifest} />} />
          <Route path="/sea/:ismId/node/:slug" element={<GraphPage world="sea" manifest={manifest} />} />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>

      <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
      <ToastHost />
    </BrowserRouter>
  );
}
