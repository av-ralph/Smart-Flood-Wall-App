import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { api, messageOf, type Alert, type Device, type Reading } from '../api';
import { cm, dateTime } from '../format';
import { alertText, t } from '../i18n';
import { space, STATUS, statusOf } from '../theme';
import { BrandScreen, BrandTitle, DevicePicker, Empty, ListSkeleton, Notice, Row, Segmented, StatusBadge, T, s } from '../ui';

type Tab = 'alerts' | 'readings';

/** Past Warning and Critical alerts, and the latest readings, for the chosen wall. */
export function History({ devices, selected, onSelect, now }: { devices: Device[] | null; selected: Device | null; onSelect: (id: string) => void; now: number }) {
  const [tab, setTab] = useState<Tab>('alerts');
  const [readings, setReadings] = useState<Reading[] | null>(null);
  const [alerts, setAlerts] = useState<Alert[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const d = selected ?? devices?.[0] ?? null;

  const load = useCallback(async () => {
    if (!d) return;
    setRefreshing(true);
    try {
      const [r, a] = await Promise.all([api.readings(d.id, 40), api.alerts(200)]);
      setReadings(r);
      setAlerts(a.filter((x) => x.device_id === d.id && (x.kind === 'warning' || x.kind === 'critical')).slice(0, 40));
      setError(null);
    } catch (e) { setError(messageOf(e)); }
    finally { setRefreshing(false); }
  }, [d?.id]);

  useEffect(() => { setReadings(null); setAlerts(null); load(); }, [load]);

  const header = <BrandTitle title={t('hist.title')} subtitle={d ? `${d.code} · ${d.name}` : undefined} />;
  if (!devices) return <BrandScreen top={header}><ListSkeleton /></BrandScreen>;
  if (!d) return <BrandScreen top={header}><Empty icon="hardware-chip-outline" title={t('common.noSensors')} body={t('hist.noSensorsBody')} /></BrandScreen>;

  const loaded = readings && alerts;
  return (
    <BrandScreen top={header} onRefresh={load} refreshing={refreshing}>
      <DevicePicker devices={devices} value={d.id} onChange={onSelect} />
      <Segmented value={tab} onChange={setTab} options={[{ id: 'alerts', label: t('hist.alerts') }, { id: 'readings', label: t('hist.readings') }]} />
      <View style={{ height: space.smd }} />

      {error ? <Notice tone="error" title={t('hist.failed')} body={error} action={t('common.tryAgain')} onAction={load} /> : null}
      {!loaded && !error ? <ListSkeleton rows={6} /> : null}

      {loaded && tab === 'alerts' && (alerts.length === 0
        ? <Empty icon="checkmark-circle-outline" title={t('hist.noAlerts')} body={t('hist.noAlertsBody', { code: d.code, n: cm(d.warning_cm) })} />
        : (
          <View style={s.group}>
            {alerts.map((a, i) => (
              <Row key={a.id} first={i === 0}>
                <View style={{ flex: 1, gap: space.xs }}>
                  <View style={s.rowBetween}>
                    <StatusBadge status={a.kind === 'critical' ? 'critical' : 'warning'} size="sm" />
                    <T v="caption">{dateTime(a.created_at, now)}</T>
                  </View>
                  <T v="body">{a.level_cm != null ? <T v="headline" style={s.num}>{cm(a.level_cm)} cm · </T> : null}{alertText(a, d)}</T>
                </View>
              </Row>
            ))}
          </View>
        ))}

      {loaded && tab === 'readings' && (readings.length === 0
        ? <Empty icon="water-outline" title={t('dash.noReadings')} body={t('hist.noReadingsBody', { code: d.code })} />
        : (
          <View style={s.group}>
            {readings.map((r, i) => {
              const st = statusOf(r.level_cm, d.warning_cm, d.critical_cm);
              const prev = readings[i + 1];
              const change = prev ? r.level_cm - prev.level_cm : 0;
              return (
                <Row key={r.id} first={i === 0}>
                  <T v="body" style={{ flex: 1 }}>{dateTime(r.created_at, now)}</T>
                  <T v="caption" style={[s.num, { width: 56, textAlign: 'right' }]}>
                    {Math.abs(change) >= 1 ? `${change > 0 ? '+' : '−'}${cm(Math.abs(change))}` : ''}
                  </T>
                  <View style={[s.rowCenterStart, { width: 92, justifyContent: 'flex-end' }]}>
                    {st !== 'normal' ? <Ionicons name={STATUS[st].icon} size={16} color={STATUS[st].color} accessibilityLabel={STATUS[st].label} /> : null}
                    <T v="headline" style={[s.num, st !== 'normal' && { color: STATUS[st].color }]}>{cm(r.level_cm)} cm</T>
                  </View>
                </Row>
              );
            })}
          </View>
        ))}
      {loaded ? <T v="caption" style={{ textAlign: 'center', marginTop: space.md }}>{t('hist.footer')}</T> : null}
    </BrandScreen>
  );
}
