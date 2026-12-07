import Constants from 'expo-constants';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { api, API_URL, ApiError, messageOf, type User } from '../api';
import { dateTime } from '../format';
import { space } from '../theme';
import { Bone, BrandScreen, BrandTitle, Button, Notice, Row, Section, T } from '../ui';
import { adminApi, type SystemInfo, type SystemSettings } from './adminApi';
import { PhoneAlertsSection, type AlertsState } from '../alerts';
import { ActionButton, NumberField, SwitchRow, TextField } from './parts';
import { passwordIssue } from './Users';

type Nums = { cooldown: string; offline: string; keep: string };

function ChangePassword({ email }: { email: string }) {
  const [f, setF] = useState({ current: '', next: '', again: '' });
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (v: string) => { setF((p) => ({ ...p, [k]: v })); setErrs({}); setDone(false); };

  async function save() {
    const e: Record<string, string> = {};
    if (!f.current) e.current_password = 'Enter your current password.';
    const p = passwordIssue(f.next, email);
    if (p) e.new_password = p;
    else if (f.next === f.current) e.new_password = 'Choose a password different from the current one.';
    if (f.again !== f.next) e.again = 'The two passwords do not match.';
    setErrs(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try { await api.changePassword(f.current, f.next); setF({ current: '', next: '', again: '' }); setDone(true); }
    catch (x) { if (x instanceof ApiError && Object.keys(x.errors).length) setErrs(x.errors); else setErrs({ form: messageOf(x) }); }
    finally { setBusy(false); }
  }

  return (
    <Section title="Change your password">
      <View style={{ padding: space.md, gap: space.md }}>
        {done ? <Notice tone="info" title="Password changed" body="Use the new password the next time you sign in." /> : null}
        {errs.form ? <Notice tone="error" title="Not changed" body={errs.form} /> : null}
        <TextField label="Current password" value={f.current} onChange={set('current')} error={errs.current_password} secureTextEntry autoCapitalize="none" placeholder="Your password now" />
        <TextField label="New password" value={f.next} onChange={set('next')} error={errs.new_password} secureTextEntry autoCapitalize="none" hint="At least 10 characters, letters and numbers" placeholder="Choose a new password" />
        <TextField label="New password again" value={f.again} onChange={set('again')} error={errs.again} secureTextEntry autoCapitalize="none" placeholder="Type it once more" />
        <ActionButton label="Change password" kind="secondary" icon="key-outline" onPress={save} busy={busy} />
      </View>
    </Section>
  );
}

export function AdminSystem({ user, now, onSignOut, alerts }: { user: User; now: number; onSignOut: () => void; alerts: AlertsState }) {
  const [saved, setSaved] = useState<SystemSettings | null>(null);
  const [draft, setDraft] = useState<SystemSettings | null>(null);
  const [nums, setNums] = useState<Nums>({ cooldown: '', offline: '', keep: '' });
  const [info, setInfo] = useState<SystemInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [errs, setErrs] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<{ tone: 'info' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const [st, sys] = await Promise.all([adminApi.settings(), adminApi.system()]);
      setSaved(st); setDraft(st); setInfo(sys); setError(null);
      setNums({ cooldown: String(st.alert_cooldown_min), offline: String(st.offline_after_intervals), keep: String(st.keep_readings_days) });
    } catch (e) { setError(messageOf(e)); }
    finally { setRefreshing(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const flip = (k: 'notify_warning' | 'notify_critical' | 'notify_recovered' | 'notify_offline' | 'push_enabled') => (v: boolean) => { setDraft((d) => (d ? { ...d, [k]: v } : d)); setMsg(null); };
  const num = (k: keyof Nums) => (v: string) => { setNums((p) => ({ ...p, [k]: v.replace(/[^0-9]/g, '') })); setErrs({}); setMsg(null); };

  const parsed = { alert_cooldown_min: Number(nums.cooldown), offline_after_intervals: Number(nums.offline), keep_readings_days: Number(nums.keep) };
  const changed = !!draft && !!saved && (
    (['notify_warning', 'notify_critical', 'notify_recovered', 'notify_offline', 'push_enabled'] as const).some((k) => draft[k] !== saved[k])
    || parsed.alert_cooldown_min !== saved.alert_cooldown_min || parsed.offline_after_intervals !== saved.offline_after_intervals || parsed.keep_readings_days !== saved.keep_readings_days);

  async function save() {
    if (!draft) return;
    const e: Record<string, string> = {};
    if (nums.cooldown === '' || parsed.alert_cooldown_min > 240) e.alert_cooldown_min = 'Use 0–240 minutes.';
    if (nums.offline === '' || parsed.offline_after_intervals < 2 || parsed.offline_after_intervals > 20) e.offline_after_intervals = 'Use 2–20 missed reports.';
    if (nums.keep === '' || parsed.keep_readings_days < 7 || parsed.keep_readings_days > 3650) e.keep_readings_days = 'Use 7–3650 days.';
    setErrs(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      const st = await adminApi.updateSettings({ notify_warning: draft.notify_warning, notify_critical: draft.notify_critical, notify_recovered: draft.notify_recovered, notify_offline: draft.notify_offline, push_enabled: draft.push_enabled, ...parsed });
      setSaved(st); setDraft(st);
      setMsg({ tone: 'info', text: 'Saved. New alerts follow these rules from now on.' });
    } catch (x) {
      if (x instanceof ApiError && Object.keys(x.errors).length) setErrs(x.errors);
      else setMsg({ tone: 'error', text: messageOf(x) });
    } finally { setBusy(false); }
  }

  const version = Constants.expoConfig?.version ?? '1.0.0';
  return (
    <BrandScreen top={<BrandTitle title="System" subtitle="Alert rules, data and the server" />} onRefresh={load} refreshing={refreshing}>
      {error ? <Notice tone="error" title="Could not load the settings" body={error} action="Try again" onAction={load} /> : null}
      {msg ? <Notice tone={msg.tone} title={msg.tone === 'error' ? 'Not saved' : 'Done'} body={msg.text} /> : null}

      {!draft && !error ? <Bone w="100%" h={260} /> : draft ? (
        <>
          <Section title="Which alerts are raised">
            <SwitchRow first title="Warning alerts" body="When water reaches a wall's Warning level" value={draft.notify_warning} onChange={flip('notify_warning')} />
            <SwitchRow title="Critical alerts" body="When water reaches a wall's Critical level" value={draft.notify_critical} onChange={flip('notify_critical')} />
            <SwitchRow title="Back to normal" body="When the water drops below Warning again" value={draft.notify_recovered} onChange={flip('notify_recovered')} />
            <SwitchRow title="Sensor offline" body="When an ESP32 stops reporting, and when it returns" value={draft.notify_offline} onChange={flip('notify_offline')} />
          </Section>
          {!draft.notify_critical ? <Notice tone="error" title="Critical alerts are off" body="Residents will not be told when a wall reaches Critical. Turn this back on unless you are testing." /> : null}

          <Section title="Timing and data">
            <View style={{ padding: space.md, gap: space.md }}>
              <NumberField label="Wait between repeat alerts" value={nums.cooldown} onChange={num('cooldown')} unit="min" placeholder="5" error={errs.alert_cooldown_min}
                hint="The same alert for the same wall is not repeated within this time. 0 sends every one." />
              <NumberField label="Offline after" value={nums.offline} onChange={num('offline')} unit="missed reports" placeholder="3" error={errs.offline_after_intervals}
                hint="A sensor that reports every 30 s and misses 3 reports is offline after 90 s." />
              <NumberField label="Keep readings for" value={nums.keep} onChange={num('keep')} unit="days" placeholder="90" error={errs.keep_readings_days}
                hint="Older readings are deleted each night. Alerts are kept." />
            </View>
          </Section>
          <ActionButton label="Save changes" icon="checkmark" onPress={save} busy={busy} disabled={!changed} />
        </>
      ) : null}

      <View style={{ marginTop: space.lg }}><PhoneAlertsSection prefs={alerts.prefs} setPrefs={alerts.setPrefs} title="Alerts on your own phone" /></View>

      <Section title="Server" style={{ marginTop: space.lg }}>
        <Row first><T v="subhead">Address</T><T v="body" style={{ flexShrink: 1, textAlign: 'right' }} numberOfLines={2}>{API_URL}</T></Row>
        <Row><T v="subhead">Database</T><T v="body">{info ? info.database : '—'}</T></Row>
        <Row><T v="subhead">Server time</T><T v="body">{info ? dateTime(info.server_time, now) : '—'}</T></Row>
        {info?.simulator ? <Row><T v="subhead">Simulator</T><T v="body">On (demo readings)</T></Row> : null}
        <Row><T v="subhead">App version</T><T v="body">{version}</T></Row>
      </Section>

      <Section title="Your account">
        <Row first><T v="subhead">Name</T><T v="body">{user.name}</T></Row>
        <Row><T v="subhead">Email</T><T v="body" style={{ flexShrink: 1, textAlign: 'right' }}>{user.email}</T></Row>
        <Row><T v="subhead">Role</T><T v="body">{user.is_super ? 'Super admin' : 'Admin'}</T></Row>
      </Section>
      <ChangePassword email={user.email} />
      <Button label="Sign out" variant="destructive" icon="log-out-outline" onPress={onSignOut} style={{ marginTop: space.lg }} />
    </BrandScreen>
  );
}

