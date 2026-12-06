export type ThemeMode = 'auto' | 'sky' | 'sea' | 'nihilism';

export const DESIGN_TOKENS = {
  version: '1.5.1',
  colors: {
    sky: {
      obsidian: '#070B1A',
      deep: '#0A0F24',
      light: '#1B2350',
      surface: 'rgba(8, 12, 28, 0.62)',
    },
    sea: {
      abyss: '#030F15',
      deep: '#04141C',
      light: '#0B3D44',
      surface: 'rgba(4, 18, 25, 0.64)',
    },
    nihilism: {
      bg: '#05070F',
    },
    gold: {
      primary: '#D9A441',
      light: '#E8C47A',
      bright: '#F2DCA8',
      antique: '#9A7432',
      hairline: 'rgba(217, 164, 65, 0.18)',
      border: 'rgba(217, 164, 65, 0.28)',
      glow: 'rgba(217, 164, 65, 0.32)',
      veil: 'rgba(217, 164, 65, 0.07)',
    },
    text: {
      ivory: '#F5F1E6',
      primary: 'rgba(245, 241, 230, 0.92)',
      secondary: 'rgba(245, 241, 230, 0.78)',
      muted: 'rgba(245, 241, 230, 0.68)',
      onAccent: '#070B1A',
    },
    status: {
      success: '#4ADE80',
      warning: '#E8C47A',
      error: '#F87171',
    },
  },
  typeScale: [14, 15, 17, 20, 24, 32, 48, 72, 120] as const,
  spacingScale: [4, 8, 16, 24, 32, 48, 80, 128] as const,
  controlHeight: 40,
  radii: {
    tag: 4,
    control: 8,
    card: 16,
    drawer: 24,
    folio: 2,
  },
  motionMs: {
    fast: 120,
    normal: 200,
    slow: 320,
    cinematic: 600,
  },
  easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
} as const;
