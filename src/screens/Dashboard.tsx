import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { api, type Alert, type Device, type Reading } from '../api';
import { ago, clock, cm, dateTime } from '../format';
import { C, space, STATUS, statusOf, type } from '../theme';
import type { Feed } from '../useFeed';
import { alertText, t } from '../i18n';
import { Bone, BrandScreen, Empty, IconTile, NavyIconButton, Notice, Row, Section, SensorPillOnNavy, StatusBadge, T, TankOnNavy, s, useWide } from '../ui';
import { WaveMark } from './WaveMark';

/** `unknown`: the server cannot be reached, so the app cannot tell whether the sensor is still reporting. */
type Conn = 'online' | 'offline' | 'waiting' | 'maintenance' | 'unknown';

/** The ESP32's own state, rechecked against the clock so it stays true while the server is unreachable. */
function connection(d: Device, now: number): Conn {
  if (d.maintenance) return 'maintenance';
  if (!d.last_seen_at) return 'waiting';
  // the server's rule: offline after 3 missed reports, never sooner than 90 s
  const fresh = now - new Date(d.last_seen_at).getTime() <= Math.max(90, d.report_interval_s * 3) * 1000;
  return d.online && fresh ? 'online' : 'offline';
}

function meaning(d: Device) {
  const lvl = d.last_level_cm ?? 0;
  if (d.status === 'critical') return t('dash.meanCritical');
  if (d.status === 'warning') return t('dash.meanWarning', { n: cm(d.critical_cm - lvl) });
  return t('dash.meanNormal', { n: cm(d.warning_cm - lvl) });
}


export function Dashboard({ feed, selected, onSelect, now, onOpenHistory }: {
  feed: Feed; selected: Device | null; onSelect: (id: string) => void; now: number; onOpenHistory: () => void;
}) {
  const wide = useWide();
  const { devices, error, problem, updatedAt, refresh, refreshing } = feed;

  const headerRow = (
    <View style={[s.rowCenterStart, { gap: space.smd }]}>
      <WaveMark size={40} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[type.caption, { color: C.onNavy, fontWeight: '500' }]} numberOfLines={1}>{selected ? selected.name : t('tab.dashboard')}</Text>
        <Text style={[type.headline, { color: '#FFFFFF', fontSize: 19, lineHeight: 24, fontWeight: '700' }]} accessibilityRole="header" numberOfLines={1}>Smart Flood Watch</Text>
      </View>
      <NavyIconButton icon="refresh" label={t('common.refresh')} onPress={refresh} busy={refreshing} />
    </View>
  );

  // first load
  if (!devices) {
    return (
      <BrandScreen top={<>{headerRow}<View style={{ height: 180, justifyContent: 'center' }}>{error ? null : <Bone w="50%" h={52} style={{ backgroundColor: 'rgba(255,255,255,0.12)' }} />}</View></>}>
        {error ? <ConnectionNotice problem={problem} error={error} onRetry={refresh} /> : <DashboardSkeleton />}
      </BrandScreen>
    );
  }

  const banner = error ? <ConnectionNotice problem={problem} error={error} onRetry={refresh} since={updatedAt} now={now} /> : null;

  if (devices.length === 0) {
    return (
      <BrandScreen top={headerRow} onRefresh={refresh} refreshing={refreshing}>
        {banner}
        <Empty icon="hardware-chip-outline" title={t('common.noSensors')} body={t('dash.noSensorsBody')} />
      </BrandScreen>
    );
  }

  const d = selected ?? devices[0];
  const seen = connection(d, now);
  // with the server unreachable, a sensor that looked online can no longer be confirmed
  const conn: Conn = error && seen === 'online' ? 'unknown' : seen;
  const hasReading = d.last_level_cm != null && !!d.last_seen_at;
  const live = conn === 'online';

  const top = (
    <>
      {headerRow}
      <WallSwitcher devices={devices} value={d.id} onChange={onSelect} />
      {banner ? <View style={{ marginTop: space.md }}>{banner}</View> : null}

      {hasReading ? (
        <View style={{ marginTop: space.lg }}>
          <View style={s.rowBetween}>
            <Text style={[type.subhead, { color: C.onNavy, fontSize: 13 }]}>{live ? t('dash.now') : t('dash.lastKnown')}</Text>
            <SensorPillOnNavy state={conn} />
          </View>
          <View style={{ flexDirection: 'row', gap: space.md, marginTop: space.sm }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <View style={[s.rowCenterStart, { alignItems: 'flex-end', gap: space.xs }]}>
                <Text style={[type.display, { color: live ? '#FFFFFF' : '#93A9D6' }]} accessibilityLabel={`${cm(d.last_level_cm)} centimetres`}>{cm(d.last_level_cm)}</Text>
                <Text style={[type.headline, { color: C.onNavy, marginBottom: 6 }]}>cm</Text>
              </View>
              <View style={{ marginTop: space.sm }}><StatusBadge status={d.status} /></View>
              <Text style={[type.subhead, { color: C.onNavyStrong, marginTop: space.smd }]}>{live ? meaning(d) : t('dash.stale', { time: clock(d.last_seen_at!) })}</Text>
              <Text style={[type.caption, { color: '#93A9D6', marginTop: space.sm }]}>{live ? t('dash.updated') : t('dash.lastReading')} {ago(d.last_seen_at, now)} · {clock(d.last_seen_at!)}</Text>
            </View>
            <TankOnNavy d={d} height={wide ? 200 : 168} stale={!live} />
          </View>
        </View>
      ) : (
        <View style={{ marginTop: space.lg, gap: space.sm, alignItems: 'flex-start' }}>
          <SensorPillOnNavy state={conn} />
          <Text style={[type.title, { color: '#FFFFFF', fontSize: 20 }]}>{t('dash.noReadings')}</Text>
          <Text style={[type.subhead, { color: C.onNavyStrong }]}>{conn === 'maintenance' ? t('dash.maintenance', { code: d.code }) : t('dash.notSent', { code: d.code })}</Text>
        </View>
      )}
    </>
  );

  return (
    <BrandScreen top={top} onRefresh={refresh} refreshing={refreshing}>
      <View style={s.tiles}>
        <IconTile label={t('dash.sensor')} icon="hardware-chip-outline" tint={conn === 'online' ? C.onlineBg : conn === 'offline' ? C.redBg : C.offlineBg} ink={conn === 'online' ? C.online : conn === 'offline' ? C.red : C.offline}>
          <T v="headline">{t(`conn.${conn}`)}</T>
          <T v="caption" style={{ marginTop: 2 }}>
            {conn === 'online' ? t('dash.every', { n: d.report_interval_s }) : conn === 'offline' || conn === 'unknown' ? t('dash.lastReport', { ago: ago(d.last_seen_at, now) }) : conn === 'maintenance' ? (d.maintenance_note ?? t('dash.beingFixed')) : t('dash.never')}
          </T>
        </IconTile>
        <IconTile label={t('dash.lines')} icon="analytics-outline" tint={C.primarySoft} ink={C.primaryDeep}>
          <View style={{ gap: 2 }}>
            <View style={s.rowBetween}><T v="subhead" style={{ color: STATUS.warning.color, fontWeight: '600' }}>{STATUS.warning.label}</T><T v="headline" style={s.num}>{cm(d.warning_cm)} cm</T></View>
            <View style={s.rowBetween}><T v="subhead" style={{ color: STATUS.critical.color, fontWeight: '600' }}>{STATUS.critical.label}</T><T v="headline" style={s.num}>{cm(d.critical_cm)} cm</T></View>
          </View>
        </IconTile>
      </View>

      {/* the flood wall is fixed: show how much of it is still above the water */}
      <View style={[s.tile, { flexBasis: 'auto', flexGrow: 0, flexDirection: 'row', alignItems: 'center', gap: space.smd, marginTop: space.smd }]}
        accessible accessibilityLabel={`Flood wall, top at ${cm(d.wall_height_cm)} centimetres${d.last_level_cm != null ? `, water ${Math.max(0, Math.round(d.wall_height_cm - d.last_level_cm))} centimetres below the top` : ''}`}>
        <View style={[s.alertIcon, { width: 36, height: 36, borderRadius: 12, backgroundColor: C.primarySoft }]}><Ionicons name="shield-outline" size={18} color={C.primaryDeep} /></View>
        <View style={{ flex: 1 }}>
          <T v="caption" style={{ fontWeight: '600' }}>{t('dash.wallTop', { n: cm(d.wall_height_cm) })}</T>
          <T v="headline">{d.last_level_cm == null ? t('dash.noReading')
            : d.last_level_cm >= d.wall_height_cm ? t('dash.atTop')
            : t('dash.belowTop', { n: Math.round(d.wall_height_cm - d.last_level_cm) })}</T>
        </View>
      </View>

      <Recent d={d} now={now} onOpenHistory={onOpenHistory} />

      <T v="caption" style={{ textAlign: 'center', marginTop: space.lg }}>
        {d.location ? `${d.location} · ` : ''}{t('dash.refreshes')}{updatedAt ? t('dash.last', { time: clock(new Date(updatedAt).toISOString()) }) : ''}.
        {'\n'}{t('dash.aid')}
      </T>
    </BrandScreen>
  );
}

/** Wall chooser on the navy header: up to three as a segmented control, more as a scrolling row. */
function WallSwitcher({ devices, value, onChange }: { devices: Device[]; value: string; onChange: (id: string) => void }) {
  if (devices.length < 2) return null;
  return (
    <View style={{ flexDirection: 'row', flexWrap: devices.length > 3 ? 'wrap' : 'nowrap', gap: 4, padding: 4, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.10)', marginTop: space.md }}
      accessibilityRole="tablist" accessibilityLabel="Choose a wall">
      {devices.map((d) => {
        const on = d.id === value;
        return (
          <Pressable key={d.id} onPress={() => onChange(d.id)} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={`${d.code}, ${d.name}`}
            style={({ pressed }) => ({ flex: devices.length > 3 ? undefined : 1, minWidth: 72, height: 36, paddingHorizontal: space.sm, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? '#FFFFFF' : 'transparent', opacity: pressed ? 0.8 : 1 })}>
            <Text style={[type.subhead, { fontWeight: '600', color: on ? C.navy : C.onNavyStrong }]} numberOfLines={1}>{d.code}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Phone offline vs server down vs server error: each says what is wrong and that the data shown may be old. */
function ConnectionNotice({ problem, error, onRetry, since, now }: { problem: string | null; error: string; onRetry: () => void; since?: number | null; now?: number }) {
  const stale = since ? t('common.showingFrom', { ago: ago(new Date(since).toISOString(), now) }) : '';
  if (problem === 'offline') return <Notice tone="warn" icon="wifi-outline" title={t('common.offlineTitle')} body={`${error}${stale}`} action={t('common.tryAgain')} onAction={onRetry} />;
  return <Notice tone="error" icon="cloud-offline-outline" title={problem === 'server' ? t('common.serverProblem') : t('common.serverDown')} body={`${error}${stale}`} action={t('common.tryAgain')} onAction={onRetry} />;
}

/** The latest Warning or Critical alert, and the last few readings. Secondary to the reading above. */
function Recent({ d, now, onOpenHistory }: { d: Device; now: number; onOpenHistory: () => void }) {
  const [readings, setReadings] = useState<Reading[] | null>(null);
  const [alert, setAlert] = useState<Alert | null | undefined>(undefined);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const [r, a] = await Promise.all([api.readings(d.id, 5), api.alerts(100)]);
        if (!alive) return;
        setReadings(r);
        setAlert(a.find((x) => x.device_id === d.id && (x.kind === 'warning' || x.kind === 'critical')) ?? null);
        setFailed(false);
      } catch { if (alive) setFailed(true); }
    };
    setReadings(null); setAlert(undefined);
    load();
    const t = setInterval(load, 30_000);
    return () => { alive = false; clearInterval(t); };
  }, [d.id]);

  const more = (
    <Pressable onPress={onOpenHistory} accessibilityRole="button" hitSlop={8}>
      <Text style={[type.subhead, { color: C.primary, fontWeight: '600' }]}>{t('dash.seeHistory')}</Text>
    </Pressable>
  );

  return (
    <>
      <Section title={t('dash.latestAlert')}>
        {alert === undefined ? <Row first><Bone w="70%" h={16} /></Row>
          : alert === null ? (
            <Row first>
              <View style={[s.alertIcon, { backgroundColor: STATUS.normal.bg }]}><Ionicons name="checkmark-circle" size={20} color={STATUS.normal.color} /></View>
              <T v="subhead" style={{ flex: 1 }}>{t('dash.noAlert', { code: d.code })}</T>
            </Row>
          ) : (() => {
            const st = STATUS[alert.kind === 'critical' ? 'critical' : 'warning'];
            return (
              <Row first>
                <View style={[s.alertIcon, { backgroundColor: st.bg }]}><Ionicons name={st.icon} size={20} color={st.color} accessibilityLabel={st.label} /></View>
                <View style={{ flex: 1, gap: 2 }}>
                  <View style={s.rowBetween}>
                    <T v="headline" style={{ fontSize: 15, color: st.color }}>{st.label}{alert.level_cm != null ? ` · ${cm(alert.level_cm)} cm` : ''}</T>
                    <T v="caption">{dateTime(alert.created_at, now)}</T>
                  </View>
                  <T v="subhead" style={{ color: C.text }}>{alertText(alert, d)}</T>
                </View>
              </Row>
            );
          })()}
      </Section>
      <Section title={t('dash.recent')} action={more}>
        {failed && !readings ? <Row first><T v="subhead">{t('dash.recentFailed')}</T></Row>
          : !readings ? [0, 1, 2].map((i) => <Row key={i} first={i === 0}><Bone w="40%" h={16} /><Bone w={64} h={16} /></Row>)
          : readings.length === 0 ? <Row first><T v="subhead">{t('dash.noReadingsDot')}</T></Row>
          : readings.map((r, i) => {
            const st = statusOf(r.level_cm, d.warning_cm, d.critical_cm);
            return (
              <Row key={r.id} first={i === 0}>
                <View style={[s.rowCenterStart, { flex: 1 }]}>
                  <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: STATUS[st].fill }} accessibilityLabel={STATUS[st].label} />
                  <T v="body">{dateTime(r.created_at, now)}</T>
                </View>
                <T v="headline" style={[s.num, st !== 'normal' && { color: STATUS[st].color }]}>{cm(r.level_cm)} cm</T>
              </Row>
            );
          })}
      </Section>
    </>
  );
}

/** The light part of the dashboard in grey, so nothing moves when the data arrives. */
function DashboardSkeleton() {
  return (
    <View style={s.tiles} accessible accessibilityLabel="Loading the water level">
      <View style={s.tile}><T v="caption">{t('dash.sensor')}</T><Bone w={90} h={22} style={{ marginTop: space.sm }} /></View>
      <View style={s.tile}><T v="caption">{t('dash.lines')}</T><Bone w="80%" h={40} style={{ marginTop: space.sm }} /></View>
    </View>
  );
}
