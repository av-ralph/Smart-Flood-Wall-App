// Times come from the server in UTC and are shown in Philippine time (UTC+8 all year, no daylight saving).
import { t } from './i18n';
const MANILA = 8 * 3600_000;

function parts(iso: string) {
  const d = new Date(new Date(iso).getTime() + MANILA);
  return { y: d.getUTCFullYear(), mo: d.getUTCMonth(), day: d.getUTCDate(), h: d.getUTCHours(), m: d.getUTCMinutes() };
}

export function clock(iso: string) {
  const { h, m } = parts(iso);
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

/** "Dec 1, 3:04 PM", or "Today, 3:04 PM". */
export function dateTime(iso: string, now = Date.now()) {
  const p = parts(iso), n = parts(new Date(now).toISOString());
  const sameDay = p.y === n.y && p.mo === n.mo && p.day === n.day;
  return `${sameDay ? t('time.today') : `${t('time.months').split(',')[p.mo]} ${p.day}`}, ${clock(iso)}`;
}

/** "12 s ago", "4 min ago", "3 h ago", "2 days ago". */
export function ago(iso: string | null | undefined, now = Date.now()) {
  if (!iso) return t('time.never');
  const s = Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));
  if (s < 60) return t('time.s', { n: s });
  if (s < 3600) return t('time.min', { n: Math.round(s / 60) });
  if (s < 86400) return t('time.h', { n: Math.round(s / 3600) });
  const d = Math.round(s / 86400);
  return d === 1 ? t('time.day') : t('time.days', { n: d });
}

export const cm = (v: number | null | undefined) => (v == null ? '—' : String(Math.round(v)));
