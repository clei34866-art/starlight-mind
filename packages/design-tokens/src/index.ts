export type ThemeMode = 'sky' | 'sea' | 'paper';

export const DESIGN_TOKENS = {
  colors: {
    sky: {
      bg: '#05070F',
      surface: 'rgba(14, 18, 34, 0.72)',
      hover: 'rgba(255, 255, 255, 0.04)',
      border: 'rgba(255, 255, 255, 0.07)',
      accent: '#F2C46D',
      star: '#F2C46D',
      starDim: '#B8955A',
      starGhost: 'rgba(242, 196, 109, 0.10)',
    },
    sea: {
      bg: '#020D14',
      surface: 'rgba(6, 23, 34, 0.72)',
      hover: 'rgba(111, 214, 210, 0.05)',
      border: 'rgba(255, 255, 255, 0.07)',
      accent: '#6FD6D2',
    },
    paper: {
      bg: '#F6F3EC',
      surface: 'rgba(255, 255, 255, 0.88)',
      hover: 'rgba(18, 24, 38, 0.05)',
      border: 'rgba(18, 24, 38, 0.12)',
      accentSky: '#8A5A08',
      accentSea: '#0B667F',
    },
    status: {
      success: '#34D399',
      warning: '#F2C46D',
      error: '#F87171',
    },
  },
  typeScale: [11, 13, 15, 17, 20, 24, 48, 96] as const,
  spacingScale: [4, 8, 16, 24, 32, 48, 80, 128] as const,
  controlHeight: 36,
  radii: {
    tag: 9999,
    control: 9999,
    card: 0,
    drawer: 0,
  },
  motionMs: {
    fast: 120,
    normal: 200,
    slow: 320,
    cinematic: 600,
  },
  easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
} as const;
