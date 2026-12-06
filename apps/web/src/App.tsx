import { Suspense, lazy, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import type { Manifest } from '@starlight/schema';
import { GraphPageSkeleton, HeroPageSkeleton, SubPageSkeleton } from './components/PageSkeletons';
import { ShortcutsModal } from './components/ShortcutsModal';
import { WorldTransition } from './components/WorldTransition';
import { dataProvider } from './data/provider';
import { CoverPage } from './pages/CoverPage';
import { useUserStore } from './store/useUserStore';
import { ToastHost } from './ui';

const SkyHeroPage = lazy(() =>
  import('./pages/SkyHeroPage').then((m) => ({ default: m.SkyHeroPage })),
);
const SeaHeroPage = lazy(() =>
  import('./pages/SeaHeroPage').then((m) => ({ default: m.SeaHeroPage })),
);
const GraphPage = lazy(() =>
  import('./pages/GraphPage').then((m) => ({ default: m.GraphPage })),
);
const UniversePage = lazy(() =>
  import('./pages/UniversePage').then((m) => ({ default: m.UniversePage })),
);
const LabPage = lazy(() =>
  import('./pages/LabPage').then((m) => ({ default: m.LabPage })),
);
const DesignSystemPage = lazy(() =>
  import('./pages/DesignSystemPage').then((m) => ({ default: m.DesignSystemPage })),
);
const BooksPage = lazy(() =>
  import('./pages/BooksPage').then((m) => ({ default: m.BooksPage })),
);
const QuickGuidePage = lazy(() =>
  import('./pages/QuickGuidePage').then((m) => ({ default: m.QuickGuidePage })),
);
const QuotesPage = lazy(() =>
  import('./pages/QuotesPage').then((m) => ({ default: m.QuotesPage })),
);
const GlossaryPage = lazy(() =>
  import('./pages/GlossaryPage').then((m) => ({ default: m.GlossaryPage })),
);
const ComparePage = lazy(() =>
  import('./pages/ComparePage').then((m) => ({ default: m.ComparePage })),
);
const TimelinePage = lazy(() =>
  import('./pages/TimelinePage').then((m) => ({ default: m.TimelinePage })),
);
const QuizPage = lazy(() =>
  import('./pages/QuizPage').then((m) => ({ default: m.QuizPage })),
);
const MyStarsPage = lazy(() =>
  import('./pages/MyStarsPage').then((m) => ({ default: m.MyStarsPage })),
);
const CinemaPage = lazy(() =>
  import('./pages/CinemaPage').then((m) => ({ default: m.CinemaPage })),
);
const ShaderLabPage = lazy(() =>
  import('./pages/ShaderLabPage').then((m) => ({ default: m.ShaderLabPage })),
);
const NotFoundPage = lazy(() =>
  import('./pages/NotFoundPage').then((m) => ({ default: m.NotFoundPage })),
);
const SearchModal = lazy(() =>
  import('./components/SearchModal').then((m) => ({ default: m.SearchModal })),
);

const ROUTE_TITLES: Array<{ test: (p: string) => boolean; key: string; title: string }> = [
  { test: (p) => p === '/', key: 'cover', title: '星空心灵 · 心理学与哲学知识星海' },
  { test: (p) => p.includes('/existentialism'), key: 'existentialism', title: '存在主义 · 星空心灵' },
  { test: (p) => p.includes('/stoicism'), key: 'stoicism', title: '斯多葛主义 · 星空心灵' },
  { test: (p) => p.includes('/nihilism'), key: 'nihilism', title: '虚无主义 · 星空心灵' },
  { test: (p) => p.includes('/psychoanalysis'), key: 'psychoanalysis', title: '精神分析 · 星空心灵' },
  { test: (p) => p.includes('/positive-psychology'), key: 'positive-psychology', title: '积极心理学 · 星空心灵' },
  { test: (p) => p.includes('/behaviorism'), key: 'behaviorism', title: '行为主义 · 星空心灵' },
  { test: (p) => p.startsWith('/universe'), key: 'universe', title: '全景星海 · 星空心灵' },
  { test: (p) => p.startsWith('/lab'), key: 'lab', title: '思想实验 · 星空心灵' },
  { test: (p) => p.startsWith('/cinema'), key: 'cinema', title: '主义影单 · 星空心灵' },
  { test: (p) => p.startsWith('/books'), key: 'books', title: '原典书架 · 星空心灵' },
  { test: (p) => p.startsWith('/my-stars'), key: 'my-stars', title: '我的星座 · 星空心灵' },
  { test: (p) => p.startsWith('/timeline'), key: 'timeline', title: '人物时间轴 · 星空心灵' },
  { test: (p) => p.startsWith('/compare'), key: 'compare', title: '概念对照 · 星空心灵' },
  { test: (p) => p.startsWith('/quiz'), key: 'quiz', title: '测验与闪卡 · 星空心灵' },
  { test: (p) => p.startsWith('/quotes'), key: 'quotes', title: '思想名句 · 星空心灵' },
  { test: (p) => p.startsWith('/glossary'), key: 'glossary', title: '术语词典 · 星空心灵' },
];

let cachedOgExt: 'png' | 'svg' | null = null;

function RouteThemeSync() {
  const { pathname } = useLocation();
  const theme = useUserStore((s) => s.theme);

  useEffect(() => {
    const resolved =
      theme === 'auto'
        ? pathname.startsWith('/sea')
          ? 'sea'
          : pathname.includes('/nihilism')
            ? 'nihilism'
            : 'sky'
        : theme;
    document.documentElement.setAttribute('data-theme', resolved);
    document.documentElement.classList.add('dark');
  }, [theme, pathname]);

  useEffect(() => {
    const matched = ROUTE_TITLES.find((r) => r.test(pathname));
    if (matched) {
      document.title = matched.title;
    } else if (pathname.startsWith('/dev/shader-lab')) {
      document.title = '金线铜版画着色器实验室 · 星空心灵';
    } else {
      document.title = '未入图海域 · 星空心灵';
    }

    const base = import.meta.env.BASE_URL || '/';
    const applyOg = (ext: 'png' | 'svg') => {
      const ogUrl = matched
        ? new URL(`${base}og/${matched.key}.${ext}`, window.location.origin).href
        : new URL(`${base}og/cover.${ext}`, window.location.origin).href;
      const ogMeta = document.querySelector('meta[property="og:image"]');
      const twMeta = document.querySelector('meta[name="twitter:image"]');
      if (ogMeta) ogMeta.setAttribute('content', ogUrl);
      if (twMeta) twMeta.setAttribute('content', ogUrl);
    };

    if (cachedOgExt) {
      applyOg(cachedOgExt);
      return;
    }
    let cancelled = false;
    void fetch(`${base}og/og-ext.txt`)
      .then((res) => (res.ok ? res.text() : 'png'))
      .then((txt) => {
        if (cancelled) return;
        cachedOgExt = txt.trim() === 'svg' ? 'svg' : 'png';
        applyOg(cachedOgExt);
      })
      .catch(() => {
        if (!cancelled) applyOg('png');
      });
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  return null;
}

export function App() {
  const [manifest, setManifest] = useState<Manifest | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchMounted, setSearchMounted] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  useEffect(() => {
    void dataProvider.getManifest().then(setManifest);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShortcutsOpen(false);
        setSearchMounted(true);
        setSearchOpen((prev) => !prev);
        return;
      }

      if (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const activeEl = document.activeElement as HTMLElement | null;
        const tag = activeEl?.tagName?.toLowerCase();
        if (tag === 'input' || tag === 'textarea' || activeEl?.isContentEditable) return;
        e.preventDefault();
        setSearchOpen(false);
        setShortcutsOpen((prev) => !prev);
      }
    };
    const onCustomOpen = () => {
      setShortcutsOpen(false);
      setSearchMounted(true);
      setSearchOpen(true);
    };
    const onCustomShortcuts = () => {
      setSearchOpen(false);
      setShortcutsOpen(true);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('starlight:open-search', onCustomOpen);
    window.addEventListener('starlight:open-shortcuts', onCustomShortcuts);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('starlight:open-search', onCustomOpen);
      window.removeEventListener('starlight:open-shortcuts', onCustomShortcuts);
    };
  }, []);

  const openSearch = () => {
    setSearchMounted(true);
    setSearchOpen(true);
  };

  return (
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <RouteThemeSync />
      <Suspense fallback={<SubPageSkeleton />}>
        <Routes>
          <Route path="/" element={<CoverPage manifest={manifest} onOpenSearch={openSearch} />} />
          <Route path="/design-system" element={<DesignSystemPage />} />
          <Route path="/universe" element={<UniversePage manifest={manifest} onOpenSearch={openSearch} />} />
          <Route path="/lab" element={<LabPage manifest={manifest} onOpenSearch={openSearch} />} />
          <Route path="/books" element={<BooksPage manifest={manifest} onOpenSearch={openSearch} />} />
          <Route path="/quick" element={<Navigate to="/quick/existentialism" replace />} />
          <Route path="/quick/:ismId" element={<QuickGuidePage manifest={manifest} onOpenSearch={openSearch} />} />
          <Route path="/quotes" element={<QuotesPage manifest={manifest} onOpenSearch={openSearch} />} />
          <Route path="/glossary" element={<GlossaryPage manifest={manifest} onOpenSearch={openSearch} />} />
          <Route path="/compare" element={<ComparePage manifest={manifest} onOpenSearch={openSearch} />} />
          <Route path="/timeline" element={<TimelinePage manifest={manifest} onOpenSearch={openSearch} />} />
          <Route path="/quiz" element={<QuizPage manifest={manifest} onOpenSearch={openSearch} />} />
          <Route path="/my-stars" element={<MyStarsPage manifest={manifest} onOpenSearch={openSearch} />} />
          <Route path="/cinema" element={<CinemaPage manifest={manifest} onOpenSearch={openSearch} />} />
          <Route path="/dev/shader-lab" element={<ShaderLabPage onOpenSearch={openSearch} />} />

          <Route path="/sky" element={<Navigate to="/sky/existentialism" replace />} />
          <Route
            path="/sky/:ismId"
            element={
              <Suspense fallback={<HeroPageSkeleton world="sky" manifest={manifest} onOpenSearch={openSearch} />}>
                <SkyHeroPage manifest={manifest} onOpenSearch={openSearch} />
              </Suspense>
            }
          />
          <Route
            path="/sky/:ismId/graph"
            element={
              <Suspense fallback={<GraphPageSkeleton world="sky" />}>
                <GraphPage world="sky" manifest={manifest} />
              </Suspense>
            }
          />
          <Route
            path="/sky/:ismId/node/:slug"
            element={
              <Suspense fallback={<GraphPageSkeleton world="sky" />}>
                <GraphPage world="sky" manifest={manifest} />
              </Suspense>
            }
          />

          <Route path="/sea" element={<Navigate to="/sea/psychoanalysis" replace />} />
          <Route
            path="/sea/:ismId"
            element={
              <Suspense fallback={<HeroPageSkeleton world="sea" manifest={manifest} onOpenSearch={openSearch} />}>
                <SeaHeroPage manifest={manifest} onOpenSearch={openSearch} />
              </Suspense>
            }
          />
          <Route
            path="/sea/:ismId/graph"
            element={
              <Suspense fallback={<GraphPageSkeleton world="sea" />}>
                <GraphPage world="sea" manifest={manifest} />
              </Suspense>
            }
          />
          <Route
            path="/sea/:ismId/node/:slug"
            element={
              <Suspense fallback={<GraphPageSkeleton world="sea" />}>
                <GraphPage world="sea" manifest={manifest} />
              </Suspense>
            }
          />

          <Route path="*" element={<NotFoundPage onOpenSearch={openSearch} />} />
        </Routes>
      </Suspense>

      {searchMounted && (
        <Suspense fallback={null}>
          <SearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
        </Suspense>
      )}
      <ShortcutsModal open={shortcutsOpen} onClose={() => setShortcutsOpen(false)} />
      <WorldTransition />
      <ToastHost />
    </BrowserRouter>
  );
}
