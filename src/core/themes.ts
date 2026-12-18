import type { ThemeOption } from './types';

export interface ThemeMeta {
  id: ThemeOption;
  label: string;
  tagline: string;
  fontLabel: string;
  styleLabel: string;
  isDarkScheme: boolean;
  metaThemeColor: string;
  /** Preview swatches rendered in the Settings -> Appearance selector (matching CSS tokens). */
  preview: {
    canvas: string;
    surface: string;
    sidebar: string;
    border: string;
    ink: string;
    muted: string;
    accent: string;
    accentFg: string;
    displayFont: string;
    cardRadius: string;
    btnRadius: string;
    btnShadow: string;
    cardBorderWidth: string;
    cardShadow: string;
    hasGrid?: boolean;
  };
  /** Recharts palette and geometry matching each theme. */
  chart: {
    grid: string;
    tick: string;
    primary: string;
    secondary: string;
    tertiary: string;
    cursor: string;
    barRadius: [number, number, number, number];
    hBarRadius: [number, number, number, number];
    areaOpacity: number;
  };
  /** BrandMark inline colors. */
  brand: {
    bg: string;
    outerStroke: string;
    gridStroke: string;
    barStroke: string;
    radius: number;
  };
}

export const THEME_OPTIONS: readonly ThemeOption[] = ['dark', 'light', 'cafe', 'blueprint'] as const;

export const THEMES: Record<ThemeOption, ThemeMeta> = {
  dark: {
    id: 'dark',
    label: 'Dark',
    tagline: 'Charcoal workspace with crisp emerald accents.',
    fontLabel: 'Plus Jakarta Sans · DM Sans',
    styleLabel: 'Flat · Soft corners',
    isDarkScheme: true,
    metaThemeColor: '#0E1113',
    preview: {
      canvas: '#0E1113',
      surface: '#15191C',
      sidebar: '#15191C',
      border: '#252B30',
      ink: '#F1F3F5',
      muted: '#8A939C',
      accent: '#10B981',
      accentFg: '#052E16',
      displayFont: '"Plus Jakarta Sans", sans-serif',
      cardRadius: '6px',
      btnRadius: '5px',
      btnShadow: 'none',
      cardBorderWidth: '1px',
      cardShadow: 'none',
    },
    chart: {
      grid: '#252B30',
      tick: '#8A939C',
      primary: '#10B981',
      secondary: '#2DD4BF',
      tertiary: '#64748B',
      cursor: 'rgba(255,255,255,0.04)',
      barRadius: [3, 3, 0, 0],
      hBarRadius: [0, 3, 3, 0],
      areaOpacity: 0.14,
    },
    brand: {
      bg: '#1B2024',
      outerStroke: 'rgba(16, 185, 129, 0.4)',
      gridStroke: '#10B981',
      barStroke: '#F1F3F5',
      radius: 6,
    },
  },
  light: {
    id: 'light',
    label: 'Light',
    tagline: 'Clean bright paper canvas for daylight counters.',
    fontLabel: 'Plus Jakarta Sans · DM Sans',
    styleLabel: 'Flat · Soft corners',
    isDarkScheme: false,
    metaThemeColor: '#F6F7F8',
    preview: {
      canvas: '#F6F7F8',
      surface: '#FFFFFF',
      sidebar: '#FFFFFF',
      border: '#D4DAE0',
      ink: '#121619',
      muted: '#636E77',
      accent: '#047857',
      accentFg: '#FFFFFF',
      displayFont: '"Plus Jakarta Sans", sans-serif',
      cardRadius: '6px',
      btnRadius: '5px',
      btnShadow: 'none',
      cardBorderWidth: '1px',
      cardShadow: 'none',
    },
    chart: {
      grid: '#E2E6EA',
      tick: '#636E77',
      primary: '#047857',
      secondary: '#0F766E',
      tertiary: '#475569',
      cursor: 'rgba(0,0,0,0.04)',
      barRadius: [3, 3, 0, 0],
      hBarRadius: [0, 3, 3, 0],
      areaOpacity: 0.14,
    },
    brand: {
      bg: '#0E1113',
      outerStroke: 'rgba(16, 185, 129, 0.4)',
      gridStroke: '#10B981',
      barStroke: '#F1F3F5',
      radius: 6,
    },
  },
  cafe: {
    id: 'cafe',
    label: 'Warm Café',
    tagline: 'Cozy oat milk, roasted espresso, and rounded charm.',
    fontLabel: 'Fraunces · Nunito',
    styleLabel: 'Pill buttons · Cozy depth',
    isDarkScheme: false,
    metaThemeColor: '#F4EBE0',
    preview: {
      canvas: '#F4EBE0',
      surface: '#FFFBF5',
      sidebar: '#FAF2E6',
      border: '#D9C0A3',
      ink: '#2D1B12',
      muted: '#765643',
      accent: '#7A3B1E',
      accentFg: '#FFFBF5',
      displayFont: '"Fraunces", Georgia, serif',
      cardRadius: '12px',
      btnRadius: '9999px',
      btnShadow: '0 2px 0 #441E0D',
      cardBorderWidth: '1px',
      cardShadow: '0 4px 12px -4px rgba(72, 40, 20, 0.16)',
    },
    chart: {
      grid: '#E4D3BE',
      tick: '#765643',
      primary: '#8B4523',
      secondary: '#3F6F52',
      tertiary: '#B57B56',
      cursor: 'rgba(122, 59, 30, 0.06)',
      barRadius: [8, 8, 2, 2],
      hBarRadius: [2, 8, 8, 2],
      areaOpacity: 0.18,
    },
    brand: {
      bg: '#7A3B1E',
      outerStroke: 'rgba(255, 251, 245, 0.45)',
      gridStroke: '#F4D7B6',
      barStroke: '#FFFBF5',
      radius: 10,
    },
  },
  blueprint: {
    id: 'blueprint',
    label: 'Blueprint',
    tagline: 'Drafting-table navy with crisp grid lines and gold ink.',
    fontLabel: 'Archivo · IBM Plex Mono',
    styleLabel: 'Sharp edges · Stamp buttons',
    isDarkScheme: true,
    metaThemeColor: '#08172B',
    preview: {
      canvas: '#08172B',
      surface: '#0E233F',
      sidebar: '#0B1C34',
      border: '#356296',
      ink: '#F0F6FC',
      muted: '#8AAED3',
      accent: '#F5B700',
      accentFg: '#071322',
      displayFont: '"Archivo", sans-serif',
      cardRadius: '0px',
      btnRadius: '0px',
      btnShadow: '2px 2px 0 #3D6FA8',
      cardBorderWidth: '1.5px',
      cardShadow: '3px 3px 0 #050F1D',
      hasGrid: true,
    },
    chart: {
      grid: '#21426A',
      tick: '#8AAED3',
      primary: '#F5B700',
      secondary: '#5EEAD4',
      tertiary: '#7BA7D9',
      cursor: 'rgba(245, 183, 0, 0.08)',
      barRadius: [0, 0, 0, 0],
      hBarRadius: [0, 0, 0, 0],
      areaOpacity: 0.12,
    },
    brand: {
      bg: '#0E233F',
      outerStroke: '#3D6FA8',
      gridStroke: '#F5B700',
      barStroke: '#F0F6FC',
      radius: 0,
    },
  },
};

export function isThemeOption(value: unknown): value is ThemeOption {
  return typeof value === 'string' && (THEME_OPTIONS as readonly string[]).includes(value);
}

export function getThemeMeta(theme: ThemeOption): ThemeMeta {
  return THEMES[theme] ?? THEMES.dark;
}

export function getNextTheme(current: ThemeOption): ThemeOption {
  const idx = THEME_OPTIONS.indexOf(current);
  return THEME_OPTIONS[(idx + 1) % THEME_OPTIONS.length];
}

export function applyThemeToDocument(theme: ThemeOption): void {
  if (typeof document === 'undefined') return;
  const meta = getThemeMeta(theme);
  const root = document.documentElement;
  root.setAttribute('data-theme', meta.id);
  if (meta.isDarkScheme) {
    root.classList.add('dark');
  } else {
    root.classList.remove('dark');
  }
  const themeColorTag = document.querySelector('meta[name="theme-color"]');
  if (themeColorTag) {
    themeColorTag.setAttribute('content', meta.metaThemeColor);
  }
  try {
    localStorage.setItem('kssm_theme', meta.id);
  } catch {
    // Ignore restricted storage contexts.
  }
}
