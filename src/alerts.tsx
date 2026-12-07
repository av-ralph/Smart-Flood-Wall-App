// Flood alerts on this phone: the first-run prompt and the settings section (residents' Settings, admins' System).
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, Switch, View } from 'react-native';
import { checkPermission, disablePush, enablePush, loadPrefs, markAsked, openPhoneSettings, problemText, pushSupported, useAlertNotifications, type PushPrefs, type PushProblem } from './push';
import { t } from './i18n';
import { AlertPrimer } from './sheets';
import { C, space } from './theme';
import { Notice, Row, Section, Segmented, T, s } from './ui';

export interface AlertsState { prefs: PushPrefs | null; setPrefs: (p: PushPrefs) => void }

/** Loads this phone's choice, refreshes its registration, and offers the prompt once on first launch. */
export function useAlertSetup() {
  const [prefs, setPrefs] = useState<PushPrefs | null>(null);
  const [prompt, setPrompt] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<PushProblem>(null);

  useEffect(() => {
    let alive = true;
    loadPrefs().then(checkPermission).then((p) => {
      if (!alive) return;
      setPrefs(p);
      // give the dashboard a moment to appear before asking
      if (!p.enabled && !p.asked && pushSupported) setTimeout(() => alive && setPrompt(true), 1200);
    });
    return () => { alive = false; };
  }, []);

  const allow = useCallback(async () => {
    setBusy(true);
    const r = await enablePush(false);
    setBusy(false); setPrefs(r.prefs); setProblem(r.problem); setPrompt(false);
  }, []);
  // watch for new alerts and show them as notifications while the app runs
  useAlertNotifications(prefs);

  const later = useCallback(async () => { setPrompt(false); await markAsked(); setPrefs(await loadPrefs()); }, []);

  const primer = (
    <>
      <AlertPrimer visible={prompt} onAllow={allow} onLater={later} busy={busy} />
      {problem ? <ProblemToast problem={problem} onClose={() => setProblem(null)} /> : null}
    </>
  );
  return { prefs, setPrefs, primer, alertsOn: !!prefs?.enabled };
}

function ProblemToast({ problem, onClose }: { problem: Exclude<PushProblem, null>; onClose: () => void }) {
  useEffect(() => { const t = setTimeout(onClose, 8000); return () => clearTimeout(t); }, [onClose]);
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: space.md, right: space.md, top: 56, alignItems: 'center' }}>
      <Pressable onPress={problem === 'denied' ? openPhoneSettings : onClose} accessibilityRole="button"
        style={{ width: '100%', maxWidth: 520, flexDirection: 'row', gap: 10, alignItems: 'center', padding: 14, borderRadius: 16, backgroundColor: '#0F1E46', boxShadow: '0 10px 30px rgba(0,0,0,0.25)' }}>
        <Ionicons name="notifications-off-outline" size={20} color="#FCD34D" />
        <T v="subhead" style={{ flex: 1, color: '#FFFFFF' }}>{problemText(problem)}{problem === 'denied' ? t('pa.tapSettings') : ''}</T>
      </Pressable>
    </View>
  );
}

/** "Flood alerts on this phone": on/off, which alerts, the loud alarm, and what to do when it cannot work. */
export function PhoneAlertsSection({ prefs, setPrefs, title }: AlertsState & { title?: string }) {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<PushProblem>(pushSupported ? null : 'unsupported');
  const base: PushPrefs = prefs ?? { enabled: false, criticalOnly: false, asked: true, loudAlarm: true };

  async function apply(next: Partial<PushPrefs>, turnOn = base.enabled) {
    const want = { ...base, ...next };
    if (!turnOn) { const r = await disablePush(); setPrefs({ ...r.prefs, criticalOnly: want.criticalOnly, loudAlarm: want.loudAlarm }); setProblem(r.problem); return; }
    setBusy(true);
    const r = await enablePush(want.criticalOnly, want.loudAlarm);
    setBusy(false); setPrefs(r.prefs); setProblem(r.problem);
  }

  const on = base.enabled;
  const sw = (value: boolean, onChange: (v: boolean) => void, label: string, disabled = false) => (
    <Switch value={value} onValueChange={onChange} disabled={busy || disabled || !pushSupported} trackColor={{ true: C.primary, false: '#CBD5E1' }} thumbColor="#FFFFFF" accessibilityLabel={label} />
  );
  return (
    <Section title={title ?? t('pa.title')}>
      <Row first>
        <View style={[s.alertIcon, { width: 36, height: 36, borderRadius: 12, backgroundColor: on ? '#DCFCE7' : C.bg }]}>
          <Ionicons name={on ? 'notifications' : 'notifications-off-outline'} size={18} color={on ? '#15803D' : C.muted} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <T v="headline" style={{ fontSize: 15 }}>{on ? t('pa.on') : t('pa.off')}</T>
          <T v="caption">{on ? t('pa.onBody') : t('pa.offBody')}</T>
        </View>
        {sw(on, (v) => apply({}, v), t('pa.title'))}
      </Row>
      <View style={[s.rowLine, { padding: space.md, gap: space.sm, opacity: on ? 1 : 0.6 }]}>
        <T v="caption" style={{ fontSize: 13, color: C.text, fontWeight: '600' }}>{t('pa.which')}</T>
        <Segmented value={base.criticalOnly ? 'critical' : 'all'} onChange={(v) => apply({ criticalOnly: v === 'critical' })}
          options={[{ id: 'all', label: t('pa.both') }, { id: 'critical', label: t('pa.critOnly') }]} />
        <T v="caption">{base.criticalOnly ? t('pa.critOnlyBody') : t('pa.bothBody')}</T>
      </View>
      <Row>
        <View style={[s.alertIcon, { width: 36, height: 36, borderRadius: 12, backgroundColor: base.loudAlarm && on ? '#FEE2E2' : C.bg }]}>
          <Ionicons name={base.loudAlarm ? 'megaphone' : 'megaphone-outline'} size={18} color={base.loudAlarm && on ? '#DC2626' : C.muted} />
        </View>
        <View style={{ flex: 1, gap: 2, opacity: on ? 1 : 0.6 }}>
          <T v="headline" style={{ fontSize: 15 }}>{t('pa.loud')}</T>
          <T v="caption">{t('pa.loudBody')}</T>
        </View>
        {sw(base.loudAlarm, (v) => apply({ loudAlarm: v }), t('pa.loud'), !on)}
      </Row>
      {on ? (
        <View style={[s.rowLine, { padding: space.md, flexDirection: 'row', gap: 10 }]}>
          <Ionicons name="information-circle-outline" size={18} color={C.muted} />
          <T v="caption" style={{ flex: 1 }}>{t('pa.note')}</T>
        </View>
      ) : null}
      {problem ? (
        <View style={[s.rowLine, { padding: space.md }]}>
          <Notice tone={problem === 'unsupported' ? 'info' : 'warn'} icon="notifications-off-outline" title={problem === 'denied' ? t('pa.blocked') : t('pa.notHere')}
            body={problemText(problem)} action={problem === 'denied' ? t('pa.openSettings') : undefined}
            onAction={problem === 'denied' ? openPhoneSettings : undefined} />
        </View>
      ) : null}
    </Section>
  );
}
