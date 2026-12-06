import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Search } from 'lucide-react';
import { TopHudBar } from '../components/TopHudBar';
import { CornerFrame, DiverSilhouetteIllustration } from '../components/art';

interface NotFoundPageProps {
  onOpenSearch: () => void;
}

/**
 * 铜版画 404 未入图海区页面（项目书 §7 G 组）
 */
export function NotFoundPage({ onOpenSearch }: NotFoundPageProps) {
  const navigate = useNavigate();

  return (
    <>
      <TopHudBar mode="subpage" onOpenSearch={onOpenSearch} />

      <main
        data-testid="not-found-page"
        className="flex min-h-screen w-full items-center justify-center px-6 py-24 text-[var(--text-primary)]"
        style={{ background: 'var(--bg-sea-gradient)' }}
      >
        <div className="w-full max-w-[560px]">
          <CornerFrame seaSurface className="flex flex-col items-center p-10 text-center">
            <DiverSilhouetteIllustration className="h-32 w-40" />

            <div className="num mt-3 text-[14px] text-[var(--accent-gold-light)]">404 · 未入图海域</div>
            <h1 className="font-serif-display mt-2 text-[28px] font-bold text-[var(--text-ivory)] md:text-[32px]">
              这片海域尚未绘入星图
            </h1>
            <p className="mt-3 max-w-[28em] text-[15px] leading-[1.7] text-[var(--text-secondary)]">
              你要寻找的坐标或许已经迁移或暂未开放，可以回到星空与深海双界封面，或使用全站搜索直达目标节点。
            </p>

            <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => navigate('/')}
                className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-[var(--radius-control)] bg-[var(--accent-gold)] px-6 text-[15px] font-semibold text-[var(--text-on-accent)] transition hover:bg-[var(--accent-gold-light)]"
              >
                <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
                <span>回到双界封面</span>
              </button>

              <button
                type="button"
                onClick={onOpenSearch}
                className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-[var(--radius-control)] border border-[var(--accent-gold-border)] bg-[var(--surface-folio)] px-5 text-[14px] text-[var(--text-primary)] transition hover:border-[var(--accent-gold)]"
              >
                <Search className="h-4 w-4 text-[var(--accent-gold-light)]" strokeWidth={1.5} />
                <span>打开搜索 (⌘K)</span>
              </button>
            </div>
          </CornerFrame>
        </div>
      </main>
    </>
  );
}
