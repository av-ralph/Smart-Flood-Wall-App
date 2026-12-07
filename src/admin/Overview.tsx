import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { api, messageOf, type Alert, type Device } from '../api';
import { ago, cm, dateTime } from '../format';
import { WaveMark } from '../screens/WaveMark';
import { C, space, STATUS, type } from '../theme';
import type { Feed } from '../useFeed';
import { Bone, BrandScreen, Empty, NavyIconButton, Notice, Row, Section, StatusBadge, T, s } from '../ui';
import { adminApi, type AuditRow, type SeriesPoint } from './adminApi';
import { LevelChart, NavyStat } from './parts';

/** Healthy, Warning, Critical, Offline, Not connected or Maintenance: the five states an admin tells apart. */
export function sensorState(d: Device, now: number) {
  if (d.maintenance) return { key: 'maintenance', label: 'Maintenance', fg: C.amber, bg: C.amberBg, icon: 'construct-outline' as const };
  if (!d.last_seen_at) return { key: 'waiting', label: 'Not connected', fg: C.offline, bg: C.offlineBg, icon: 'help-circle-outline' as const };
  const fresh = now - new Date(d.last_seen_at).getTime() <= Math.max(90, d.report_interval_s * 3) * 1000;
  if (!d.online || !fresh) return { key: 'offline', label: 'Offline', fg: C.red, bg: C.redBg, icon: 'cloud-offline-outline' as const };
  const st = STATUS[d.status];
  return { key: d.status, label: d.status === 'normal' ? 'Healthy' : st.label, fg: st.color, bg: st.bg, icon: st.icon };
}

export function AdminOverview({ feed, now, onOpenDevices, userName, superAdmin }: { feed: Feed; now: number; onOpenDevices: () => void; userName: string; superAdmin?: boolean }) {
  const { devices, error, refresh, refreshing } = feed;
  const [users, setUsers] = useState<number | null>(null);
  const [alerts, setAlerts] = useState<Alert[] | null>(null);
  const [audit, setAudit] = useState<AuditRow[] | null>(null);
  const [series, setSeries] = useState<SeriesPoint[] | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const chartDevice = devices?.find((d) => d.id === picked) ?? devices?.find((d) => d.last_seen_at) ?? devices?.[0] ?? null;

  const load = useCallback(async () => {
    try {
      const [u, a, l] = await Promise.all([adminApi.users(), api.alerts(200), adminApi.audit(6)]);
      setUsers(u.filter((x) => x.role === 'admin' && x.active).length);
      setAlerts(a);
      setAudit(l.rows);
      setLoadError(null);
    } catch (e) { setLoadError(messageOf(e)); }
  }, []);
  useEffect(() => { load(); const t = setInterval(load, 30_000); return () => clearInterval(t); }, [load]);

  useEffect(() => {
    if (!chartDevice) return;
    let alive = true;
    setSeries(null);
    adminApi.series(chartDevice.id, 24, 30).then((p) => alive && setSeries(p)).catch(() => alive && setSeries([]));
    return () => { alive = false; };
  }, [chartDevice?.id]);

  const all = devices ?? [];
  const states = all.map((d) => sensorState(d, now));
  const online = states.filter((x) => !['offline', 'waiting', 'maintenance'].includes(x.key)).length;
  const dayAgo = now - 86_400_000;
  const recent = (alerts ?? []).filter((a) => new Date(a.created_at).getTime() >= dayAgo);
  const warn24 = recent.filter((a) => a.kind === 'warning').length;
  const crit24 = recent.filter((a) => a.kind === 'critical').length;
  const worst = states.some((x) => x.key === 'critical') ? 'critical' : states.some((x) => x.key === 'warning') ? 'warning' : states.some((x) => x.key === 'offline') ? 'offline' : 'ok';
  const statusLine = !devices ? 'Checking the system…'
    : worst === 'critical' ? `${states.filter((x) => x.key === 'critical').length} wall at Critical`
    : worst === 'warning' ? `${states.filter((x) => x.key === 'warning').length} wall above Warning`
    : worst === 'offline' ? `${states.filter((x) => x.key === 'offline').length} sensor offline`
    : 'All walls normal';
  const statusColor = worst === 'critical' ? '#FCA5A5' : worst === 'warning' ? '#FCD34D' : worst === 'offline' ? '#FECACA' : '#86EFAC';

  const top = (
    <>
      <View style={[s.rowCenterStart, { gap: space.smd }]}>
        <WaveMark size={40} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[type.caption, { color: C.onNavy }]} numberOfLines={1}>{superAdmin ? 'Super admin' : 'Admin'} · {userName}</Text>
          <Text style={[type.headline, { color: '#FFFFFF', fontSize: 19, lineHeight: 24, fontWeight: '700' }]} accessibilityRole="header">Admin Dashboard</Text>
        </View>
        <NavyIconButton icon="refresh" label="Refresh" onPress={() => { refresh(); load(); }} busy={refreshing} />
      </View>
      <View style={[s.rowCenterStart, { marginTop: space.md, gap: space.sm }]} accessible accessibilityLabel={`System status: ${statusLine}`}>
        <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: statusColor }} />
        <Text style={[type.headline, { color: '#FFFFFF' }]}>{statusLine}</Text>
        {error ? <Text style={[type.caption, { color: '#FECACA' }]}>· server not answering</Text> : null}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: space.md }}>
        <NavyStat label="Admin accounts" value={users == null ? '—' : String(users)} sub="residents need none" />
        <NavyStat label="ESP32 devices" value={devices ? String(all.length) : '—'} sub={`${online} active now`} />
        <NavyStat label="Warning alerts" value={alerts ? String(warn24) : '—'} sub="last 24 hours" />
        <NavyStat label="Critical alerts" value={alerts ? String(crit24) : '—'} sub="last 24 hours" />
      </View>
    </>
  );

  return (
    <BrandScreen top={top} onRefresh={() => { refresh(); load(); }} refreshing={refreshing}>
      {error ? <Notice tone="error" icon="cloud-offline-outline" title="Server unavailable" body={error} action="Try again" onAction={refresh} /> : null}
      {loadError ? <Notice tone="error" title="Some admin data did not load" body={loadError} action="Try again" onAction={load} /> : null}

      <Section style={{ marginTop: space.xs }} title="Current water levels" action={<Pressable onPress={onOpenDevices} accessibilityRole="button" hitSlop={8}><Text style={[type.subhead, { color: C.primary, fontWeight: '600' }]}>Manage devices</Text></Pressable>}>
        {!devices ? [0, 1].map((i) => <Row key={i} first={i === 0}><Bone w="50%" h={16} /><Bone w={70} h={16} /></Row>)
          : all.length === 0 ? <Row first><T v="subhead">No ESP32 devices yet. Add one in Devices.</T></Row>
          : all.map((d, i) => {
            const st = states[i];
            return (
              <Row key={d.id} first={i === 0} onPress={() => setPicked(d.id)} label={`${d.code}, ${st.label}, ${cm(d.last_level_cm)} centimetres`}>
                <View style={[s.alertIcon, { backgroundColor: st.bg }]}><Ionicons name={st.icon} size={20} color={st.fg} /></View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <T v="headline" style={{ fontSize: 15 }} numberOfLines={1}>{d.code} · {d.name}</T>
                  <T v="caption">{st.label} · {d.last_seen_at ? `last report ${ago(d.last_seen_at, now)}` : 'never reported'}</T>
                </View>
                <T v="headline" style={[s.num, { color: st.key === 'critical' || st.key === 'warning' ? st.fg : C.text }]}>{d.last_level_cm == null ? '—' : `${cm(d.last_level_cm)} cm`}</T>
              </Row>
            );
          })}
      </Section>

      {chartDevice ? (
        <Section title={`${chartDevice.code}: last 24 hours`}>
          <View style={{ padding: space.md }}>
            {series ? <LevelChart points={series} warning={chartDevice.warning_cm} critical={chartDevice.critical_cm} /> : <Bone w="100%" h={180} />}
            <View style={[s.rowCenterStart, { gap: space.md, marginTop: space.sm }]}>
              <Key color={C.primary} label="Water level" />
              <Key color="#D97706" label={`Warning ${cm(chartDevice.warning_cm)}`} dashed />
              <Key color="#DC2626" label={`Critical ${cm(chartDevice.critical_cm)}`} dashed />
            </View>
          </View>
        </Section>
      ) : null}

      <Section title="Recent flood alerts">
        {!alerts ? <Row first><Bone w="70%" h={16} /></Row>
          : alerts.filter((a) => a.kind === 'warning' || a.kind === 'critical').length === 0 ? <Row first><T v="subhead">No Warning or Critical alerts recorded.</T></Row>
          : alerts.filter((a) => a.kind === 'warning' || a.kind === 'critical').slice(0, 5).map((a, i) => (
            <Row key={a.id} first={i === 0}>
              <View style={{ flex: 1, gap: 4 }}>
                <View style={s.rowBetween}><StatusBadge status={a.kind === 'critical' ? 'critical' : 'warning'} size="sm" /><T v="caption">{dateTime(a.created_at, now)}</T></View>
                <T v="subhead" style={{ color: C.text }}>{a.message}</T>
              </View>
            </Row>
          ))}
      </Section>

      <Section title="Recent activity">
        {!audit ? <Row first><Bone w="70%" h={16} /></Row>
          : audit.length === 0 ? <Row first><T v="subhead">Nothing recorded yet.</T></Row>
          : audit.map((r, i) => (
            <Row key={r.id} first={i === 0}>
              <View style={{ flex: 1, gap: 2 }}>
                <T v="subhead" style={{ color: C.text }}>{r.summary}</T>
                <T v="caption">{r.actor_email ?? 'System'} · {dateTime(r.created_at, now)}</T>
              </View>
            </Row>
          ))}
      </Section>
      {devices && all.length === 0 ? <View style={{ marginTop: space.md }}><Empty icon="hardware-chip-outline" title="No devices" body="Add the first ESP32 on the Devices tab." /></View> : null}
    </BrandScreen>
  );
}

function Key({ color, label, dashed }: { color: string; label: string; dashed?: boolean }) {
  return (
    <View style={s.rowCenterStart}>
      <View style={{ width: 14, height: 0, borderTopWidth: 2, borderColor: color, borderStyle: dashed ? 'dashed' : 'solid' }} />
      <T v="caption">{label}</T>
    </View>
  );
}
