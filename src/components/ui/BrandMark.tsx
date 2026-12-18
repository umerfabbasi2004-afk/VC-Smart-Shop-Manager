import { getThemeMeta } from '../../core/themes';
import type { ThemeOption } from '../../core/types';

interface BrandMarkProps {
  theme?: ThemeOption;
  className?: string;
}

export function BrandMark({ theme = 'dark', className = 'h-7 w-7' }: BrandMarkProps) {
  const { brand } = getThemeMeta(theme);

  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden="true" className={className}>
      <rect
        x="1"
        y="1"
        width="30"
        height="30"
        rx={brand.radius}
        fill={brand.bg}
        stroke={brand.outerStroke}
        strokeWidth="1.5"
      />
      <rect
        x="7.5"
        y="7.5"
        width="17"
        height="17"
        rx={theme === 'cafe' ? 3 : 0}
        stroke={brand.gridStroke}
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M7.5 13H24.5" stroke={brand.gridStroke} strokeWidth="1.8" />
      <path d="M14 13V24.5" stroke={brand.gridStroke} strokeWidth="1.8" />
      <path d="M11 10.25H21" stroke={brand.barStroke} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M17.5 17H21.5" stroke={brand.barStroke} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M17.5 20.5H20" stroke={brand.barStroke} strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
