// Pieces used across the admin screens: a confirmation dialog, a water-level chart, a stat tile and a switch row.
import { Ionicons } from '@expo/vector-icons';
import { useState, type ComponentProps, type ReactNode } from 'react';
import { ActivityIndicator, Modal, Pressable, Switch, Text, TextInput, View } from 'react-native';
import Svg, { Line, Path, Text as SvgText } from 'react-native-svg';
import { clock } from '../format';
import { C, space, type } from '../theme';
import { T, s, type IconName } from '../ui';
import type { SeriesPoint } from './adminApi';

// ---------------------------------------------------------------- confirmation

export interface ConfirmOptions { title: string; body: string; action: string; danger?: boolean; typeToConfirm?: string }

/** One confirmation dialog for every destructive action. Works the same on phones and in the browser. */
export function useConfirm() {
  const [pending, setPending] = useState<(ConfirmOptions & { resolve: (ok: boolean) => void }) | null>(null);
  const [typed, setTyped] = useState('');
  const ask = (o: ConfirmOptions) => new Promise<boolean>((resolve) => { setTyped(''); setPending({ ...o, resolve }); });
  const close = (ok: boolean) => { pending?.resolve(ok); setPending(null); };
  const ok = !pending?.typeToConfirm || typed.trim().toUpperCase() === pending.typeToConfirm.toUpperCase();
  const dialog = (
    <Modal visible={!!pending} transparent animationType="fade" onRequestClose={() => close(false)}>
      <View style={{ flex: 1, backgroundColor: 'rgba(1, 27, 93, 0.45)', justifyContent: 'center', padding: space.md }}>
        {pending ? (
          <View style={{ backgroundColor: C.surface, borderRadius: 24, padding: 20, gap: space.smd, width: '100%', maxWidth: 420, alignSelf: 'center' }} accessibilityViewIsModal>
            <Text style={type.title} accessibilityRole="header">{pending.title}</Text>
            <T v="subhead" style={{ color: C.text }}>{pending.body}</T>
            {pending.typeToConfirm ? (
              <View style={{ gap: 6 }}>
                <T v="caption" style={{ fontSize: 13, color: C.text, fontWeight: '600' }}>Type {pending.typeToConfirm} to confirm</T>
                <TextInput value={typed} onChangeText={setTyped} autoCapitalize="characters" autoCorrect={false} style={s.input} accessibilityLabel={`Type ${pending.typeToConfirm} to confirm`} />
              </View>
            ) : null}
            <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.xs }}>
              <Pressable onPress={() => close(false)} accessibilityRole="button" style={({ pressed }) => [s.btn, { flex: 1, borderColor: C.border, backgroundColor: pressed ? C.bg : C.surface }]}>
                <Text style={[type.headline, { color: C.primaryDeep }]}>Cancel</Text>
              </Pressable>
              <Pressable onPress={() => ok && close(true)} disabled={!ok} accessibilityRole="button" accessibilityState={{ disabled: !ok }}
                style={({ pressed }) => [s.btn, { flex: 1, borderColor: 'transparent', backgroundColor: pending.danger ? '#DC2626' : C.primary, opacity: !ok ? 0.45 : pressed ? 0.85 : 1 }]}>
                <Text style={[type.headline, { color: '#FFFFFF' }]}>{pending.action}</Text>
              </Pressable>
            </View>
          </View>
        ) : null}
      </View>
    </Modal>
  );
  return { ask, dialog };
}

// ---------------------------------------------------------------- chart

/** 24 hours of water level as a line, with the Warning and Critical lines. Times in Philippine time. */
export function LevelChart({ points, warning, critical, height = 180 }: { points: SeriesPoint[]; warning: number; critical: number; height?: number }) {
  const [w, setW] = useState(0);
  if (!points.length) {
    return <View style={{ height, alignItems: 'center', justifyContent: 'center' }}><T v="subhead">No readings in the last 24 hours.</T></View>;
  }
  const padL = 34, padB = 20, padT = 8;
  const max = Math.max(critical * 1.15, ...points.map((p) => p.max_cm));
  const t0 = new Date(points[0].t).getTime(), t1 = Math.max(t0 + 1, new Date(points[points.length - 1].t).getTime());
  const x = (t: string) => padL + ((new Date(t).getTime() - t0) / (t1 - t0)) * Math.max(1, w - padL - 4);
  const y = (v: number) => padT + (1 - v / max) * (height - padT - padB);
  const line = points.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)} ${y(p.level_cm).toFixed(1)}`).join(' ');
  const ticks = [0, Math.round(max / 2), Math.round(max)];
  const last = points[points.length - 1];
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height }} accessible
      accessibilityLabel={`Water level over the last 24 hours. Latest ${Math.round(last.level_cm)} centimetres. Warning ${warning}, Critical ${critical}.`}>
      {w ? (
        <Svg width={w} height={height}>
          {ticks.map((v) => (
            <SvgText key={v} x={padL - 6} y={y(v) + 4} fontSize={10} fill={C.muted} textAnchor="end">{v}</SvgText>
          ))}
          {ticks.map((v) => <Line key={`g${v}`} x1={padL} x2={w - 4} y1={y(v)} y2={y(v)} stroke={C.hairline} strokeWidth={1} />)}
          <Line x1={padL} x2={w - 4} y1={y(critical)} y2={y(critical)} stroke="#DC2626" strokeWidth={1.5} strokeDasharray="5 4" />
          <Line x1={padL} x2={w - 4} y1={y(warning)} y2={y(warning)} stroke="#D97706" strokeWidth={1.5} strokeDasharray="5 4" />
          <Path d={line} stroke={C.primary} strokeWidth={2.5} fill="none" strokeLinejoin="round" strokeLinecap="round" />
          <SvgText x={padL} y={height - 4} fontSize={10} fill={C.muted}>{t1 - t0 > 12 * 3600_000 ? `Yesterday ${clock(points[0].t)}` : clock(points[0].t)}</SvgText>
          <SvgText x={w - 4} y={height - 4} fontSize={10} fill={C.muted} textAnchor="end">{clock(last.t)}</SvgText>
        </Svg>
      ) : null}
    </View>
  );
}

// ---------------------------------------------------------------- small parts

/** A number on the navy header: label above, value below. */
export function NavyStat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <View style={{ flexBasis: '45%', flexGrow: 1, padding: space.smd, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.10)' }} accessible accessibilityLabel={`${label}: ${value}${sub ? `, ${sub}` : ''}`}>
      <Text style={[type.caption, { color: C.onNavy }]}>{label}</Text>
      <Text style={[type.title, { color: '#FFFFFF', fontSize: 22, lineHeight: 28, fontVariant: ['tabular-nums'] }]}>{value}</Text>
      {sub ? <Text style={[type.caption, { color: '#93A9D6' }]} numberOfLines={1}>{sub}</Text> : null}
    </View>
  );
}

/** A setting with a switch, its title and one line of explanation. */
export function SwitchRow({ title, body, value, onChange, first }: { title: string; body: string; value: boolean; onChange: (v: boolean) => void; first?: boolean }) {
  return (
    <View style={[s.row, !first && s.rowLine]}>
      <View style={{ flex: 1, gap: 2 }}>
        <T v="headline" style={{ fontSize: 15 }}>{title}</T>
        <T v="caption" style={{ fontSize: 12 }}>{body}</T>
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: C.primary, false: '#CBD5E1' }} thumbColor="#FFFFFF" accessibilityLabel={title} />
    </View>
  );
}

/** A numeric field with a unit, for thresholds and settings. */
export function NumberField({ label, value, onChange, unit, error, hint, placeholder }: { label: string; value: string; onChange: (v: string) => void; unit: string; error?: string; hint?: string; placeholder?: string }) {
  return (
    <View style={{ gap: 6, flex: 1, minWidth: 0 }}>
      <T v="caption" style={{ fontSize: 13, color: C.text, fontWeight: '600' }}>{label}</T>
      <View style={[{ flexDirection: 'row', alignItems: 'center', height: 50, paddingHorizontal: 14, borderRadius: 14, borderWidth: 1, borderColor: error ? C.red : '#E2E9F3', backgroundColor: C.surface }]}>
        <TextInput value={value} onChangeText={onChange} keyboardType="number-pad" accessibilityLabel={label} placeholder={placeholder} placeholderTextColor="#9AA8BC"
          style={{ flex: 1, minWidth: 0, fontSize: 16, color: C.text, height: '100%', outlineStyle: 'none' } as never} />
        <T v="subhead">{unit}</T>
      </View>
      {error ? <Text style={s.err} accessibilityRole="alert">{error}</Text> : hint ? <T v="caption">{hint}</T> : null}
    </View>
  );
}

/** A text field for the admin forms. */
export function TextField({ label, value, onChange, error, hint, ...rest }: { label: string; value: string; onChange: (v: string) => void; error?: string; hint?: string } & Omit<ComponentProps<typeof TextInput>, 'value' | 'onChangeText' | 'onChange'>) {
  return (
    <View style={{ gap: 6, flex: 1, minWidth: 0 }}>
      <T v="caption" style={{ fontSize: 13, color: C.text, fontWeight: '600' }}>{label}</T>
      <TextInput value={value} onChangeText={onChange} accessibilityLabel={label} placeholderTextColor="#9AA8BC" {...rest}
        style={[s.input, { height: 50, minHeight: 50, borderColor: error ? C.red : '#E2E9F3' }]} />
      {error ? <Text style={s.err} accessibilityRole="alert">{error}</Text> : hint ? <T v="caption">{hint}</T> : null}
    </View>
  );
}

/** A primary or secondary action button with an optional icon and a busy state. */
export function ActionButton({ label, onPress, icon, kind = 'primary', busy, disabled }: { label: string; onPress: () => void; icon?: IconName; kind?: 'primary' | 'secondary' | 'danger'; busy?: boolean; disabled?: boolean }) {
  const bg = kind === 'primary' ? C.primary : C.surface;
  const fg = kind === 'primary' ? '#FFFFFF' : kind === 'danger' ? C.red : C.primaryDeep;
  return (
    <Pressable onPress={onPress} disabled={busy || disabled} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ busy: !!busy, disabled: !!disabled }}
      style={({ pressed }) => [s.btn, { backgroundColor: bg, borderColor: kind === 'primary' ? bg : kind === 'danger' ? '#F3C4C4' : C.border, opacity: disabled ? 0.5 : pressed ? 0.85 : 1, flexDirection: 'row', gap: 8 }]}>
      {busy ? <ActivityIndicator color={fg} /> : <>{icon ? <Ionicons name={icon} size={18} color={fg} /> : null}<Text style={[type.headline, { color: fg }]}>{label}</Text></>}
    </Pressable>
  );
}

export const Gap = ({ h = space.smd }: { h?: number }) => <View style={{ height: h }} />;
export type { ReactNode };
