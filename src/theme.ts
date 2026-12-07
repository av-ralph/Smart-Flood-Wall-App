// Smart Flood Watch design tokens: the one source for colours, spacing, corner radius and type.
// Components import these; screens import components. A visual value used twice belongs here.
import type { TextStyle } from 'react-native';
import type { Status } from './api';
import { t } from './i18n';

/** Brand: blue, light blue and white. Status colours are kept apart from the brand so Normal never looks like "blue UI". */
export const C = {
  primary: '#2563EB',
  primaryDeep: '#1D4ED8',
  primarySoft: '#DBEAFE',
  // the logo's navy, behind the header of every main screen, and the text colours that read on it
  navy: '#011B5D',
  onNavy: '#BFD3F7',
  onNavyStrong: '#DCE7FB',
  bg: '#F4F8FC',
  surface: '#FFFFFF',
  text: '#172033',
  muted: '#5B6B80',      // the brief's #64748B, one step darker so it holds 4.5:1 on the pale background too
  border: '#E6EDF6',
  hairline: '#EDF1F6',
  skeleton: '#E6EDF5',
  // sensor connection, separate from flood status
  online: '#15803D',
  onlineBg: '#DCFCE7',
  offline: '#475569',
  offlineBg: '#EEF2F6',
  // emphasis for notices (amber), errors (red), placeholders
  amber: '#B45309',
  amberBg: '#FEF3C7',
  red: '#B91C1C',
  redBg: '#FEE2E2',
};

/** Normal, Warning, Critical: always shown with an icon and a word, never colour alone. */
export const STATUS: Record<Status, { label: string; color: string; bg: string; fill: string; icon: 'checkmark-circle' | 'warning' | 'alert-circle' }> = {
  normal: { get label() { return t('status.normal'); }, color: '#0F766E', bg: '#CCFBF1', fill: '#14B8A6', icon: 'checkmark-circle' },
  warning: { get label() { return t('status.warning'); }, color: '#B45309', bg: '#FEF3C7', fill: '#F59E0B', icon: 'warning' },
  critical: { get label() { return t('status.critical'); }, color: '#B91C1C', bg: '#FEE2E2', fill: '#EF4444', icon: 'alert-circle' },
};

/** 4-point grid; 12 recurs between cards, so it has its own step. */
export const space = { xs: 4, sm: 8, smd: 12, md: 16, lg: 24, xl: 32 } as const;

export const radius = { sm: 8, md: 12, lg: 20, xl: 24, pill: 999 } as const;

/** Six sizes in the whole app. `display` is the water level only. */
export const type = {
  display: { fontSize: 46, lineHeight: 52, fontWeight: '700', color: C.text, letterSpacing: -1, fontVariant: ['tabular-nums'] },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '700', color: C.text },
  headline: { fontSize: 17, lineHeight: 22, fontWeight: '600', color: C.text },
  body: { fontSize: 16, lineHeight: 22, fontWeight: '400', color: C.text },
  subhead: { fontSize: 14, lineHeight: 20, fontWeight: '400', color: C.muted },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '500', color: C.muted },
} as const satisfies Record<string, TextStyle>;

/** The same rule the server uses (server/src/report.ts statusOf), for past readings in lists. */
export const statusOf = (level: number, warning: number, critical: number): Status =>
  level >= critical ? 'critical' : level >= warning ? 'warning' : 'normal';
