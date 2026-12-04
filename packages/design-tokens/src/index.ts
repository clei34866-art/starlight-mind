export type ThemeMode = 'sky' | 'sea' | 'paper';

export const DESIGN_TOKENS = {
  colors: {
    sky: {
      bg: '#070B1A',
      surface: '#0D1329',
      hover: '#141D3B',
      border: 'rgba(255, 255, 255, 0.12)',
      accent: '#E4B363',
    },
    sea: {
      bg: '#04131C',
      surface: '#091E2B',
      hover: '#102B3D',
      border: 'rgba(255, 255, 255, 0.12)',
      accent: '#5CE1E6',
    },
    paper: {
      bg: '#F6F3EC',
      surface: '#FFFFFF',
      hover: '#EDE8DC',
      border: 'rgba(18, 24, 38, 0.14)',
      accentSky: '#9A6510',
      accentSea: '#0E7490',
    },
    status: {
      success: '#34D399',
      warning: '#FBBF24',
      error: '#F87171',
    },
  },
  typeScale: [12, 13, 15, 17, 20, 24, 32, 48, 72, 120] as const,
  spacingScale: [4, 8, 16, 24, 32, 48, 80, 128] as const,
  radii: {
    tag: 4,
    control: 8,
    card: 16,
    drawer: 24,
  },
  motionMs: {
    fast: 120,
    normal: 200,
    slow: 320,
    cinematic: 600,
  },
  easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
} as const;
