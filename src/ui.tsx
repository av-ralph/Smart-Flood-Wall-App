// Smart Flood Watch components. Every value comes from theme.ts; screens compose these.
import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps, ReactNode } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, useWindowDimensions, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import type { Device, Status } from './api';
import { cm } from './format';
import { t } from './i18n';
import { C, radius, space, STATUS, type } from './theme';

export type IconName = ComponentProps<typeof Ionicons>['name'];

// ---------------------------------------------------------------- text

export function T({ v = 'body', style, children, ...rest }: { v?: keyof typeof type; style?: StyleProp<TextStyle>; children: ReactNode } & Omit<ComponentProps<typeof Text>, 'style'>) {
  return <Text style={[type[v], style]} {...rest}>{children}</Text>;
}

// ---------------------------------------------------------------- layout

/** A scrolling screen: safe-area aware, one edge padding, centred at a readable width on tablets. */
export function Screen({ header, children, onRefresh, refreshing = false }: {
  header: ReactNode; children: ReactNode; onRefresh?: () => void; refreshing?: boolean;
}) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.bg }}
      contentContainerStyle={[s.screen, { paddingTop: insets.top + space.smd }]}
      refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[C.primary]} tintColor={C.primary} /> : undefined}
    >
      {header}
      {children}
    </ScrollView>
  );
}

/** Screen title row: a title, an optional line under it, and one optional action on the right. */
export function Header({ title, subtitle, context, leading, action }: { title: string; subtitle?: string; context?: string; leading?: ReactNode; action?: ReactNode }) {
  return (
    <View style={s.header}>
      {leading}
      <View style={{ flex: 1, minWidth: 0 }}>
        {context ? <T v="subhead" style={{ fontSize: 13, lineHeight: 18 }} numberOfLines={1}>{context}</T> : null}
        <T v="title" style={context ? { fontSize: 20, lineHeight: 26 } : { fontSize: 24, lineHeight: 30 }} accessibilityRole="header" numberOfLines={1}>{title}</T>
        {subtitle ? <T v="subhead" style={{ fontSize: 13, lineHeight: 18 }} numberOfLines={1}>{subtitle}</T> : null}
      </View>
      {action}
    </View>
  );
}

/** The one container for a block of content. */
export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>;
}

/** A titled group of rows on one surface, split by hairlines (not a card per row). */
export function Section({ title, action, children, style }: { title?: string; action?: ReactNode; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ marginTop: space.lg }, style]}>
      {title || action ? (
        <View style={[s.rowBetween, { marginBottom: space.sm, paddingHorizontal: space.xs }]}>
          {title ? <T v="headline">{title}</T> : <View />}
          {action}
        </View>
      ) : null}
      <View style={s.group}>{children}</View>
    </View>
  );
}

/** One row in a Section. The hairline sits above every row but the first. */
export function Row({ first, children, onPress, label }: { first?: boolean; children: ReactNode; onPress?: () => void; label?: string }) {
  const style = [s.row, !first && s.rowLine];
  if (!onPress) return <View style={style}>{children}</View>;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [style, pressed && { backgroundColor: C.bg }]}>
      {children}
    </Pressable>
  );
}

// ---------------------------------------------------------------- controls

const BTN = {
  primary: { bg: C.primary, fg: '#FFFFFF', border: C.primary },
  secondary: { bg: C.surface, fg: C.primaryDeep, border: C.border },
  destructive: { bg: C.surface, fg: C.red, border: '#F3C4C4' },
} as const;

export function Button({ label, onPress, variant = 'primary', icon, disabled, busy, style }: {
  label: string; onPress: () => void; variant?: keyof typeof BTN; icon?: IconName; disabled?: boolean; busy?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const v = BTN[variant];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || busy}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!(disabled || busy), busy: !!busy }}
      style={({ pressed }) => [s.btn, { backgroundColor: v.bg, borderColor: v.border }, (disabled || busy) && { opacity: 0.5 }, pressed && { opacity: 0.75 }, style]}
    >
      {busy ? <ActivityIndicator color={v.fg} /> : (
        <View style={s.rowCenter}>
          {icon ? <Ionicons name={icon} size={20} color={v.fg} /> : null}
          <Text style={[type.headline, { color: v.fg }]}>{label}</Text>
        </View>
      )}
    </Pressable>
  );
}

/** A round icon-only button; the label is read by screen readers. */
export function IconButton({ icon, label, onPress, busy, tint = C.primary }: { icon: IconName; label: string; onPress: () => void; busy?: boolean; tint?: string }) {
  return (
    <Pressable onPress={onPress} disabled={busy} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ busy: !!busy }} hitSlop={4}
      style={({ pressed }) => [s.iconBtn, pressed && { backgroundColor: C.primarySoft }]}>
      {busy ? <ActivityIndicator color={tint} /> : <Ionicons name={icon} size={22} color={tint} />}
    </Pressable>
  );
}

/** Two or three choices side by side. */
export function Segmented<K extends string>({ value, options, onChange }: { value: K; options: { id: K; label: string }[]; onChange: (k: K) => void }) {
  return (
    <View style={s.segmented} accessibilityRole="tablist">
      {options.map((o) => {
        const on = o.id === value;
        return (
          <Pressable key={o.id} onPress={() => onChange(o.id)} accessibilityRole="tab" accessibilityState={{ selected: on }}
            style={[s.segment, on && { backgroundColor: C.surface, boxShadow: '0 1px 2px rgba(15, 23, 42, 0.08)' }]}>
            <Text style={[type.subhead, { fontWeight: '600', color: on ? C.primaryDeep : C.muted }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Chips to choose a wall when there is more than one. */
export function DevicePicker({ devices, value, onChange }: { devices: Device[]; value: string | null; onChange: (id: string) => void }) {
  if (devices.length < 2) return null;
  if (devices.length <= 3) {
    return (
      <View style={[s.segmented, { marginBottom: space.smd }]} accessibilityRole="tablist" accessibilityLabel="Choose a wall">
        {devices.map((d) => {
          const on = d.id === value;
          return (
            <Pressable key={d.id} onPress={() => onChange(d.id)} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={`${d.code}, ${d.name}`}
              style={({ pressed }) => [s.segment, on && { backgroundColor: C.surface, boxShadow: '0 1px 2px rgba(15, 23, 42, 0.08)' }, pressed && { opacity: 0.8 }]}>
              {/* the code only: the header above already names the chosen wall in full */}
              <Text style={[type.subhead, { fontWeight: '600', color: on ? C.primaryDeep : C.muted }]} numberOfLines={1}>{d.code}</Text>
            </Pressable>
          );
        })}
      </View>
    );
  }
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: space.smd, flexGrow: 0 }} contentContainerStyle={{ gap: space.sm }}>
      {devices.map((d) => {
        const on = d.id === value;
        return (
          <Pressable key={d.id} onPress={() => onChange(d.id)} accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={`${d.code}, ${d.name}`}
            style={[s.chip, on && { backgroundColor: C.primary, borderColor: C.primary }]}>
            <Text style={[type.subhead, { fontWeight: '600', color: on ? '#FFFFFF' : C.text }]} numberOfLines={1}>{d.code} · {d.name}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

// ---------------------------------------------------------------- status

/** Normal / Warning / Critical with its icon and word, so it reads without colour too. */
export function StatusBadge({ status, size = 'md', muted }: { status: Status; size?: 'sm' | 'md'; muted?: boolean }) {
  const st = STATUS[status];
  const big = size === 'md';
  return (
    <View style={[s.badge, { backgroundColor: muted ? C.offlineBg : st.bg }, big && { paddingHorizontal: 10, paddingVertical: 5 }]}
      accessible accessibilityLabel={`Status ${st.label}`}>
      <Ionicons name={st.icon} size={big ? 18 : 14} color={muted ? C.offline : st.color} />
      <Text style={[big ? type.headline : type.caption, { color: muted ? C.offline : st.color, fontWeight: '700' }]}>{st.label}</Text>
    </View>
  );
}

/** The ESP32's connection: a dot and a word. Separate from the phone's own internet. */
export function SensorPill({ state }: { state: 'online' | 'offline' | 'waiting' | 'maintenance' | 'unknown' }) {
  const m = {
    online: { label: t('pill.online'), color: C.online, bg: C.onlineBg },
    unknown: { label: t('pill.unknown'), color: C.offline, bg: C.offlineBg },
    offline: { label: t('pill.offline'), color: C.red, bg: C.redBg },
    waiting: { label: t('pill.waiting'), color: C.offline, bg: C.offlineBg },
    maintenance: { label: t('pill.maintenance'), color: C.amber, bg: C.amberBg },
  }[state];
  return (
    <View style={[s.badge, { backgroundColor: m.bg }]} accessible accessibilityLabel={m.label}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: m.color }} />
      <Text style={[type.caption, { color: m.color, fontWeight: '700' }]}>{m.label}</Text>
    </View>
  );
}

/**
 * A vertical tank drawn to the wall's height: it fills to the reading in the status colour, with the Warning and
 * Critical lines labelled beside it. `stale` greys the water when the reading is not live.
 */
export function Tank({ d, height = 176, stale }: { d: Device; height?: number; stale?: boolean }) {
  const top = Math.max(d.wall_height_cm, d.critical_cm, 1);
  const pct = (v: number) => Math.min(1, Math.max(0, v) / top);
  const level = Math.max(0, d.last_level_cm ?? 0);
  const marks: [number, string, string][] = [[d.critical_cm, STATUS.critical.label, STATUS.critical.color], [d.warning_cm, STATUS.warning.label, STATUS.warning.color]];
  return (
    <View style={{ flexDirection: 'row', gap: space.sm, height }} accessible
      accessibilityLabel={`Tank: water at ${cm(level)} of ${cm(d.wall_height_cm)} centimetres. Warning line ${cm(d.warning_cm)}, Critical line ${cm(d.critical_cm)}.`}>
      <View style={{ width: 58, height }}>
        {marks.map(([v, label, color]) => (
          <View key={label} style={{ position: 'absolute', right: 0, bottom: pct(v) * height - 16, alignItems: 'flex-end' }}>
            <Text style={[type.caption, { color, fontWeight: '700', fontSize: 11, lineHeight: 14 }]}>{label}</Text>
            <Text style={[type.caption, { color: C.text, fontVariant: ['tabular-nums'] }]}>{cm(v)} cm</Text>
          </View>
        ))}
      </View>
      <View style={[s.tank, { height }]}>
        <View style={{ height: pct(level) * height, backgroundColor: stale ? '#B6C2D1' : STATUS[d.status].fill }} />
        {marks.map(([v, label, color]) => <View key={label} style={[s.tankLine, { bottom: pct(v) * height, borderColor: color }]} />)}
      </View>
    </View>
  );
}

/** A small dashboard widget: label, value, one line under it. */
export function Tile({ label, icon, children, style }: { label: string; icon?: IconName; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[s.tile, style]}>
      <View style={s.rowCenterStart}>
        {icon ? <Ionicons name={icon} size={16} color={C.muted} /> : null}
        <T v="caption">{label}</T>
      </View>
      <View style={{ marginTop: space.sm }}>{children}</View>
    </View>
  );
}

// ---------------------------------------------------------------- states

/** A message in place of content: what happened and what to do. */
export function Notice({ tone = 'info', icon, title, body, action, onAction }: {
  tone?: 'info' | 'warn' | 'error'; icon?: IconName; title: string; body?: string; action?: string; onAction?: () => void;
}) {
  const t = { info: { fg: C.primaryDeep, bg: C.primarySoft, i: 'information-circle' as IconName }, warn: { fg: C.amber, bg: C.amberBg, i: 'warning' as IconName }, error: { fg: C.red, bg: C.redBg, i: 'cloud-offline' as IconName } }[tone];
  return (
    <View style={[s.notice, { backgroundColor: t.bg }]} accessibilityRole={tone === 'error' ? 'alert' : undefined}>
      <Ionicons name={icon ?? t.i} size={22} color={t.fg} style={{ marginTop: 1 }} />
      <View style={{ flex: 1 }}>
        <T v="headline" style={{ color: t.fg }}>{title}</T>
        {body ? <T v="subhead" style={{ color: C.text, marginTop: 2 }}>{body}</T> : null}
        {action && onAction ? <Button label={action} variant="secondary" onPress={onAction} style={{ alignSelf: 'flex-start', marginTop: space.smd, minHeight: 40 }} /> : null}
      </View>
    </View>
  );
}

/** An empty block keeps its frame and says why it is empty. */
export function Empty({ icon, title, body }: { icon: IconName; title: string; body?: string }) {
  return (
    <View style={s.empty}>
      <Ionicons name={icon} size={28} color={C.muted} />
      <T v="headline" style={{ textAlign: 'center' }}>{title}</T>
      {body ? <T v="subhead" style={{ textAlign: 'center' }}>{body}</T> : null}
    </View>
  );
}

/** A flat grey block at the size of what will load. */
export const Bone = ({ w, h, style }: { w: number | `${number}%`; h: number; style?: StyleProp<ViewStyle> }) => (
  <View style={[{ width: w, height: h, backgroundColor: C.skeleton, borderRadius: radius.sm }, style]} />
);

/** Rows of placeholders for lists. */
export function ListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <View style={s.group} accessible accessibilityLabel="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <View key={i} style={[s.row, i > 0 && s.rowLine]}><Bone w="55%" h={16} /><Bone w={60} h={16} /></View>
      ))}
    </View>
  );
}

// ---------------------------------------------------------------- the navy brand header (all main tabs)

/** The wave where the navy header meets the light content: the water from the logo. */
export function Wave() {
  return (
    <Svg width="100%" height={34} viewBox="0 0 390 34" preserveAspectRatio="none" style={{ marginTop: -34, marginBottom: -1 }}
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Path d="M0 18 C 60 2, 120 2, 195 16 S 330 32, 390 12 L 390 34 L 0 34 Z" fill={C.primary} opacity={0.5} />
      <Path d="M0 26 C 70 12, 140 14, 205 24 S 335 34, 390 22 L 390 34 L 0 34 Z" fill={C.bg} />
    </Svg>
  );
}

/**
 * A main tab: a navy header holding the screen's key content, a wave, then the light content area. Scrolls as one;
 * on tablets both parts centre at a readable width.
 */
export function BrandScreen({ top, children, onRefresh, refreshing = false }: {
  top: ReactNode; children: ReactNode; onRefresh?: () => void; refreshing?: boolean;
}) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: C.bg }}
      contentContainerStyle={{ paddingBottom: 120 }}
      refreshControl={onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[C.primary]} tintColor="#FFFFFF" progressBackgroundColor={C.surface} /> : undefined}
    >
      <View style={{ backgroundColor: C.navy, paddingTop: insets.top + space.md, paddingBottom: 42, paddingHorizontal: space.md }}>
        <View style={{ width: '100%', maxWidth: 920, alignSelf: 'center' }}>{top}</View>
      </View>
      <Wave />
      <View style={{ paddingHorizontal: space.md, paddingTop: space.xs, width: '100%', maxWidth: 920, alignSelf: 'center' }}>{children}</View>
    </ScrollView>
  );
}

/** Title and line under it, in white on the navy header. */
export function BrandTitle({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View>
      <Text style={[type.title, { color: '#FFFFFF', fontSize: 24, lineHeight: 30 }]} accessibilityRole="header">{title}</Text>
      {subtitle ? <Text style={[type.subhead, { color: C.onNavy, fontSize: 13, lineHeight: 18, marginTop: 2 }]}>{subtitle}</Text> : null}
    </View>
  );
}

/** A round icon button on navy. */
export function NavyIconButton({ icon, label, onPress, busy }: { icon: IconName; label: string; onPress: () => void; busy?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={busy} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ busy: !!busy }} hitSlop={4}
      style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? 'rgba(255,255,255,0.22)' : 'rgba(255,255,255,0.12)' })}>
      {busy ? <ActivityIndicator color="#FFFFFF" /> : <Ionicons name={icon} size={20} color="#FFFFFF" />}
    </Pressable>
  );
}

/** The sensor's connection as a light on the navy header. */
export function SensorPillOnNavy({ state }: { state: 'online' | 'offline' | 'waiting' | 'maintenance' | 'unknown' }) {
  const m = {
    online: { label: t('pill.online'), dot: '#4ADE80', fg: '#86EFAC', bg: 'rgba(34,197,94,0.16)' },
    unknown: { label: t('pill.unknown'), dot: '#94A3B8', fg: '#CBD5E1', bg: 'rgba(255,255,255,0.12)' },
    offline: { label: t('pill.offline'), dot: '#F87171', fg: '#FECACA', bg: 'rgba(239,68,68,0.18)' },
    waiting: { label: t('pill.waiting'), dot: '#94A3B8', fg: '#CBD5E1', bg: 'rgba(255,255,255,0.12)' },
    maintenance: { label: t('pill.maintenance'), dot: '#FBBF24', fg: '#FDE68A', bg: 'rgba(245,158,11,0.18)' },
  }[state];
  return (
    <View style={[s.badge, { backgroundColor: m.bg }]} accessible accessibilityLabel={m.label}>
      <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: m.dot }} />
      <Text style={[type.caption, { color: m.fg, fontWeight: '700' }]}>{m.label}</Text>
    </View>
  );
}

/** The tank on the navy header: lit in the status colour, grey when the reading is not live. */
export function TankOnNavy({ d, height = 168, stale }: { d: Device; height?: number; stale?: boolean }) {
  const top = Math.max(d.wall_height_cm, d.critical_cm, 1);
  const pct = (v: number) => Math.min(1, Math.max(0, v) / top);
  const level = Math.max(0, d.last_level_cm ?? 0);
  const marks: [number, string, string][] = [[d.critical_cm, STATUS.critical.label, '#FCA5A5'], [d.warning_cm, STATUS.warning.label, '#FCD34D']];
  return (
    <View style={{ flexDirection: 'row', gap: space.sm, height }} accessible
      accessibilityLabel={`Tank: water at ${cm(level)} of ${cm(d.wall_height_cm)} centimetres. Warning line ${cm(d.warning_cm)}, Critical line ${cm(d.critical_cm)}.`}>
      <View style={{ width: 52, height }}>
        {marks.map(([v, label, color]) => (
          <View key={label} style={{ position: 'absolute', right: 0, bottom: pct(v) * height - 16, alignItems: 'flex-end' }}>
            <Text style={[type.caption, { color, fontWeight: '700', fontSize: 11, lineHeight: 14 }]}>{label}</Text>
            <Text style={[type.caption, { color: '#FFFFFF', fontVariant: ['tabular-nums'] }]}>{cm(v)} cm</Text>
          </View>
        ))}
      </View>
      <View style={{ width: 54, height, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.10)', overflow: 'hidden', justifyContent: 'flex-end' }}>
        <View style={{ height: pct(level) * height, backgroundColor: stale ? '#64748B' : STATUS[d.status].fill }} />
        {marks.map(([v, label, color]) => <View key={label} style={[s.tankLine, { bottom: pct(v) * height, borderColor: color }]} />)}
      </View>
    </View>
  );
}

/** A tile with its icon in a small tinted square. */
export function IconTile({ label, icon, tint, ink, children, style }: { label: string; icon: IconName; tint: string; ink: string; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[s.tile, { paddingVertical: 14 }, style]}>
      <View style={s.rowCenterStart}>
        <View style={{ width: 28, height: 28, borderRadius: 9, backgroundColor: tint, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={icon} size={16} color={ink} />
        </View>
        <T v="caption" style={{ fontWeight: '600' }}>{label}</T>
      </View>
      <View style={{ marginTop: 10 }}>{children}</View>
    </View>
  );
}

/** True on tablets and wide screens, where two columns fit. */
export const useWide = () => useWindowDimensions().width >= 720;

export const s = StyleSheet.create({
  // the bottom bar floats over the content, so every screen leaves room for it
  screen: { paddingHorizontal: space.md, paddingBottom: 120, width: '100%', maxWidth: 920, alignSelf: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.smd, marginBottom: space.md, minHeight: 48 },
  hero: { backgroundColor: C.surface, borderRadius: radius.xl, padding: 20, borderWidth: 1, borderColor: C.border },
  card: { backgroundColor: C.surface, borderRadius: radius.lg, padding: space.md, borderWidth: 1, borderColor: C.border },
  group: { backgroundColor: C.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: C.border, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.smd, minHeight: 56, paddingHorizontal: space.md, paddingVertical: space.smd },
  rowLine: { borderTopWidth: 1, borderTopColor: C.hairline },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rowCenter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm },
  rowCenterStart: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  btn: { minHeight: 48, borderRadius: radius.md, borderWidth: 1, paddingHorizontal: space.md, alignItems: 'center', justifyContent: 'center' },
  iconBtn: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface, alignItems: 'center', justifyContent: 'center' },
  segmented: { flexDirection: 'row', backgroundColor: '#E8F0FB', borderRadius: 14, padding: 4, gap: 4 },
  segment: { flex: 1, minHeight: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.xs },
  chip: { paddingHorizontal: space.smd, minHeight: 40, justifyContent: 'center', borderRadius: radius.md, borderWidth: 1, borderColor: C.border, backgroundColor: C.surface, maxWidth: 260 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill },
  tank: { width: 56, borderRadius: 16, backgroundColor: '#EEF4FC', overflow: 'hidden', justifyContent: 'flex-end' },
  tankLine: { position: 'absolute', left: 0, right: 0, borderTopWidth: 2, borderStyle: 'dashed' },
  tile: { backgroundColor: C.surface, borderRadius: radius.lg, padding: space.md, borderWidth: 1, borderColor: C.border, flexGrow: 1, flexBasis: '40%' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.smd },
  alertIcon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  notice: { flexDirection: 'row', gap: space.smd, borderRadius: radius.lg, padding: space.md, marginBottom: space.smd },
  empty: { alignItems: 'center', gap: space.sm, padding: space.lg, backgroundColor: C.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: C.border },
  input: { minHeight: 52, borderWidth: 1, borderColor: C.border, borderRadius: radius.md, paddingHorizontal: space.md, fontSize: 16, color: C.text, backgroundColor: C.surface },
  err: { ...type.subhead, color: C.red, marginTop: space.xs },
  num: { fontVariant: ['tabular-nums'] },
});
