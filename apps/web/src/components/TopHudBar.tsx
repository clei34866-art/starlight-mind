import { Search, Volume2, VolumeX, ArrowLeft, Sparkles, Waves, Globe2, FlaskConical } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import type { WorldId } from '@starlight/schema';
import { useUserStore } from '../store/useUserStore';
import { ambientAudio } from '../audio/ambientAudio';

interface TopHudBarProps {
  mode: 'cover' | 'hero' | 'universe' | 'lab';
  activeWorld?: WorldId;
  onOpenSearch: () => void;
}

export function TopHudBar({ mode, activeWorld, onOpenSearch }: TopHudBarProps) {
  const navigate = useNavigate();
  const ambientSoundEnabled = useUserStore((s) => s.ambientSoundEnabled);
  const toggleAmbientSound = useUserStore((s) => s.toggleAmbientSound);

  const handleSoundToggle = () => {
    const next = !ambientSoundEnabled;
    toggleAmbientSound();
    ambientAudio.setEnabled(next);
  };

  return (
    <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex items-center justify-between px-8 py-6">
      <div className="pointer-events-auto flex items-center gap-3">
        {mode === 'cover' ? (
          <div className="inline-flex h-9 items-center gap-2 rounded-full border border-white/10 bg-[#080c16]/50 px-4 text-[13px] text-[#b9c3d4] backdrop-blur-md">
            <Sparkles className="h-3.5 w-3.5 text-[#e4b363]" />
            <span>双世界知识星海 · PC 桌面版</span>
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border border-white/12 bg-[#080c16]/65 px-3.5 text-[13px] text-[#b9c3d4] backdrop-blur-md transition duration-300 hover:border-white/25 hover:text-[#f5f2eb]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>海平面封面</span>
            </button>

            <div className="inline-flex h-9 items-center rounded-full border border-white/12 bg-[#080c16]/70 p-1 text-[13px] backdrop-blur-md">
              <button
                type="button"
                onClick={() => navigate('/sky/existentialism')}
                className={`inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full px-3 transition duration-300 ${
                  activeWorld === 'sky'
                    ? 'border border-[#e4b363]/35 bg-[#e4b363]/16 text-[#f6dfb2]'
                    : 'text-[#7c89a0] hover:text-[#f5f2eb]'
                }`}
              >
                <Sparkles className="h-3 w-3" />
                <span>星空 · 哲学</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('/sea/psychoanalysis')}
                className={`inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full px-3 transition duration-300 ${
                  activeWorld === 'sea'
                    ? 'border border-[#5ce1e6]/35 bg-[#5ce1e6]/16 text-[#bff6fa]'
                    : 'text-[#7c89a0] hover:text-[#f5f2eb]'
                }`}
              >
                <Waves className="h-3 w-3" />
                <span>深海 · 心理学</span>
              </button>
            </div>
          </>
        )}
      </div>

      <div className="pointer-events-auto flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => navigate('/universe')}
          data-testid="hud-universe-btn"
          className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-[13px] backdrop-blur-md transition duration-300 ${
            mode === 'universe'
              ? 'border-[#e4b363]/55 bg-[#e4b363]/18 text-[#f6dfb2]'
              : 'border-white/12 bg-[#080c16]/65 text-[#b9c3d4] hover:border-[#e4b363]/40 hover:text-[#f6dfb2]'
          }`}
        >
          <Globe2 className="h-3.5 w-3.5 text-[#e4b363]" />
          <span>3D 星海</span>
        </button>

        <button
          type="button"
          onClick={() => navigate('/lab')}
          data-testid="hud-lab-btn"
          className={`inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-[13px] backdrop-blur-md transition duration-300 ${
            mode === 'lab'
              ? 'border-[#5ce1e6]/55 bg-[#5ce1e6]/18 text-[#bff6fa]'
              : 'border-white/12 bg-[#080c16]/65 text-[#b9c3d4] hover:border-[#5ce1e6]/40 hover:text-[#bff6fa]'
          }`}
        >
          <FlaskConical className="h-3.5 w-3.5 text-[#5ce1e6]" />
          <span>思想实验</span>
        </button>

        <button
          type="button"
          onClick={onOpenSearch}
          data-testid="open-search-btn"
          className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border border-white/12 bg-[#080c16]/65 px-3.5 text-[13px] text-[#b9c3d4] backdrop-blur-md transition duration-300 hover:border-white/25 hover:text-[#f5f2eb]"
        >
          <Search className="h-3.5 w-3.5" />
          <span>跨世界搜索</span>
          <kbd className="rounded border border-white/15 bg-white/6 px-1.5 py-0.5 font-mono text-[11px] text-[#b9c3d4]">
            Ctrl+K
          </kbd>
        </button>

        <button
          type="button"
          onClick={handleSoundToggle}
          data-testid="sound-toggle-btn"
          aria-pressed={ambientSoundEnabled}
          className={`inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border px-3.5 text-[13px] backdrop-blur-md transition duration-300 ${
            ambientSoundEnabled
              ? activeWorld === 'sea'
                ? 'border-[#5ce1e6]/45 bg-[#5ce1e6]/14 text-[#bff6fa]'
                : 'border-[#e4b363]/45 bg-[#e4b363]/14 text-[#f6dfb2]'
              : 'border-white/12 bg-[#080c16]/65 text-[#b9c3d4] hover:border-white/25 hover:text-[#f5f2eb]'
          }`}
        >
          {ambientSoundEnabled ? (
            <Volume2 className={`h-3.5 w-3.5 ${activeWorld === 'sea' ? 'text-[#5ce1e6]' : 'text-[#e4b363]'}`} />
          ) : (
            <VolumeX className="h-3.5 w-3.5" />
          )}
          <span>{ambientSoundEnabled ? '氛围声 · 开启' : '氛围声 · 静音'}</span>
        </button>
      </div>
    </header>
  );
}
