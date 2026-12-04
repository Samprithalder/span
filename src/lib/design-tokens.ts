/**
 * Span Design Tokens
 * Single source of truth for colors, typography, spacing, motion, and breakpoints.
 * All values are CSS custom property compatible.
 */

export const colors = {
  // Base (Dark Mode First)
  base: '#000000',
  surface: '#0A0A0A',
  surfaceElevated: '#111111',
  border: '#1A1A1A',
  borderStrong: '#262626',

  // Text
  text: '#FAFAFA',
  textMuted: '#A3A3A3', // WCAG AA compliant on base (7.1:1)

  // Accents
  accentWarm: '#D4A574',    // Amber/Gold - primary CTAs
  accentWarmHover: '#E8B88C',
  accentWarmActive: '#B89060',
  accentCool: '#00D4AA',    // Emerald Cyan - routes, active states
  accentCoolHover: '#1AE8BE',
  accentCoolActive: '#00B894',
  accentDeep: '#6B4EFF',    // Violet - 3D glow, premium

  // Semantic
  success: '#10B981',
  successHover: '#059669',
  warning: '#F59E0B',
  warningHover: '#D97706',
  error: '#EF4444',
  errorHover: '#DC2626',

  // Overlay
  overlay: 'rgba(0, 0, 0, 0.8)',
  overlayLight: 'rgba(0, 0, 0, 0.5)',
} as const;

export const typography = {
  fonts: {
    display: 'var(--font-syne), system-ui, sans-serif',
    ui: 'var(--font-geist), system-ui, sans-serif',
    mono: 'var(--font-geist-mono), ui-monospace, monospace',
  },
  weights: {
    light: 300,
    normal: 400,
    medium: 500,
    semibold: 600,
    bold: 700,
    extrabold: 800,
  },
  sizes: {
    xs: '0.75rem',     // 12px
    sm: '0.875rem',    // 14px
    base: '1rem',      // 16px
    lg: '1.125rem',    // 18px
    xl: '1.25rem',     // 20px
    '2xl': '1.5rem',   // 24px
    '3xl': '1.875rem', // 30px
    '4xl': '2.25rem',  // 36px
    '5xl': '3rem',     // 48px
    '6xl': '3.75rem',  // 60px
    '7xl': '4.5rem',   // 72px
    '8xl': '6rem',     // 96px
  },
  lineHeights: {
    tight: 1.1,
    snug: 1.375,
    normal: 1.5,
    relaxed: 1.625,
  },
  letterSpacing: {
    tight: '-0.02em',
    normal: '0',
    wide: '0.02em',
    wider: '0.04em',
  },
} as const;

export const spacing = {
  0: '0',
  1: '0.25rem',   // 4px
  2: '0.5rem',    // 8px
  3: '0.75rem',   // 12px
  4: '1rem',      // 16px
  5: '1.25rem',   // 20px
  6: '1.5rem',    // 24px
  8: '2rem',      // 32px
  10: '2.5rem',   // 40px
  12: '3rem',     // 48px
  16: '4rem',     // 64px
  20: '5rem',     // 80px
  24: '6rem',     // 96px
  32: '8rem',     // 128px
} as const;

export const radius = {
  none: '0',
  sm: '0.25rem',   // 4px
  md: '0.5rem',    // 8px
  lg: '0.75rem',   // 12px
  xl: '1rem',      // 16px
  '2xl': '1.5rem', // 24px
  full: '9999px',
} as const;

export const shadows = {
  sm: '0 1px 2px 0 rgba(0, 0, 0, 0.3)',
  md: '0 4px 6px -1px rgba(0, 0, 0, 0.4), 0 2px 4px -2px rgba(0, 0, 0, 0.3)',
  lg: '0 10px 15px -3px rgba(0, 0, 0, 0.4), 0 4px 6px -4px rgba(0, 0, 0, 0.3)',
  xl: '0 20px 25px -5px rgba(0, 0, 0, 0.4), 0 8px 10px -6px rgba(0, 0, 0, 0.3)',
  '2xl': '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
  inner: 'inset 0 2px 4px 0 rgba(0, 0, 0, 0.3)',
  glowWarm: `0 0 20px ${colors.accentWarm}40, 0 0 40px ${colors.accentWarm}20`,
  glowCool: `0 0 20px ${colors.accentCool}40, 0 0 40px ${colors.accentCool}20`,
  glowDeep: `0 0 20px ${colors.accentDeep}40, 0 0 40px ${colors.accentDeep}20`,
} as const;

export const motion = {
  durations: {
    fast: '150ms',
    normal: '250ms',
    slow: '400ms',
  },
  easings: {
    expressive: 'cubic-bezier(0.2, 0.6, 0.2, 1)',
    easeOut: 'cubic-bezier(0, 0, 0.2, 1)',
    easeIn: 'cubic-bezier(0.4, 0, 1, 1)',
    easeInOut: 'cubic-bezier(0.4, 0, 0.2, 1)',
  },
} as const;

export const breakpoints = {
  sm: '640px',
  md: '768px',
  lg: '1024px',
  xl: '1280px',
  '2xl': '1536px',
} as const;

export const zIndex = {
  hide: -1,
  base: 0,
  dropdown: 100,
  sticky: 200,
  fixed: 300,
  modalBackdrop: 400,
  modal: 500,
  popover: 600,
  tooltip: 700,
  toast: 800,
} as const;

export const containers = {
  content: '80rem',      // 1280px
  full: '96rem',         // 1536px
  narrow: '48rem',       // 768px
} as const;

export type ColorScale = typeof colors;
export type TypographyScale = typeof typography;
export type SpacingScale = typeof spacing;
export type RadiusScale = typeof radius;
export type ShadowScale = typeof shadows;
export type MotionScale = typeof motion;