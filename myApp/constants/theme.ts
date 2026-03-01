/**
 * MediVault Design Tokens
 * ───────────────────────────────────────────────────────────────────────
 * STRICT 4-COLOR SYSTEM — Do NOT introduce any additional colors.
 *
 * 1. PRIMARY BLUE   #1B4F8A — headers, primary buttons, nav highlights, selected state
 * 2. PRIMARY GREEN  #15803D — success, completed sessions, issued prescriptions
 * 3. LIGHT BLUE     #0369A1 — awaiting, pending, informational status chips
 * 4. NEUTRAL GRAY   various shades — text, borders, disabled, empty, backgrounds
 *
 * Forbidden: gradients, neon shades, accent colors, colored shadows, 5th color.
 */

import { Platform } from 'react-native';

// ── MediVault Core Palette ───────────────────────────────────────────────
export const MV = {
  // Page & surface
  bg:        '#F8FAFC',   // page background
  surface:   '#FFFFFF',   // card / panel background
  divider:   '#F1F5F9',   // row dividers, section separators

  // 1. Primary Blue — headers, CTA buttons, selected tabs, links
  primary:     '#1B4F8A',
  primarySoft: '#EFF6FF',  // soft bg for primary chips/badges
  primaryLight:'#BFDBFE',  // border for awaiting/active states

  // 2. Primary Green — success, completed, prescription issued
  green:     '#15803D',
  greenSoft: '#DCFCE7',

  // 3. Light Blue — awaiting doctor, pending, informational
  info:      '#0369A1',
  infoSoft:  '#E0F2FE',
  infoBorder:'#BAE6FD',

  // 4. Neutral Gray scale
  text:    '#0F172A',   // primary headings
  sub:     '#475569',   // secondary body text
  muted:   '#94A3B8',   // placeholder, muted labels
  border:  '#E2E8F0',   // borders, input outlines
  gray100: '#F1F5F9',   // skeleton, disabled bg
  gray200: '#E2E8F0',   // skeleton, disabled
  gray400: '#94A3B8',   // muted icons
  gray600: '#64748B',   // secondary text (alt)

  // Error / Urgent — used ONLY for error and urgent session types
  error:     '#B91C1C',
  errorSoft: '#FEF2F2',

  // Doctor avatar palette — clinical, no neons, no pinks/oranges
  doctorAvatars: [
    '#1B4F8A', // primary blue
    '#374151', // slate-700
    '#1E40AF', // blue-800
    '#0369A1', // sky-700
    '#334155', // slate-700
    '#334155', // slate-700
    '#475569', // slate-600
    '#0F172A', // slate-900
  ],

  // Patient avatar palette — same clinical set, slightly wider range
  patientAvatars: [
    '#1B4F8A', // primary blue
    '#334155', // slate-700
    '#0F766E', // teal-800 (close enough to MV info family)
    '#374151', // slate-700
    '#475569', // slate-600
    '#0369A1', // sky-700
  ],
} as const;

// ── Legacy expo Colors (kept for ThemedText / ThemedView compatibility) ──
const tintColorLight = '#0a7ea4';
const tintColorDark = '#fff';

export const Colors = {
  light: {
    text: '#11181C',
    background: '#fff',
    tint: tintColorLight,
    icon: '#687076',
    tabIconDefault: '#687076',
    tabIconSelected: tintColorLight,
  },
  dark: {
    text: '#ECEDEE',
    background: '#151718',
    tint: tintColorDark,
    icon: '#9BA1A6',
    tabIconDefault: '#9BA1A6',
    tabIconSelected: tintColorDark,
  },
};

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: 'system-ui',
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: 'ui-serif',
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: 'ui-rounded',
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: 'ui-monospace',
  },
  default: {
    sans: 'normal',
    serif: 'serif',
    rounded: 'normal',
    mono: 'monospace',
  },
  web: {
    sans: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    serif: "Georgia, 'Times New Roman', serif",
    rounded: "'SF Pro Rounded', 'Hiragino Maru Gothic ProN', Meiryo, 'MS PGothic', sans-serif",
    mono: "SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
  },
});
