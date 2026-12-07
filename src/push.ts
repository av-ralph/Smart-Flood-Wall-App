// Flood alerts on this phone, without Firebase: while the app is running (open, or recently switched away from), it
// checks the server's alerts every 15 s and shows a local Android notification for each new one the person wants.
// Once Android puts the app to sleep, checking stops until the app is opened again.
// eslint-plugin-import cannot follow expo-notifications' `export *` of its enums (AndroidImportance is exported from
// build/index.js via NotificationChannelManager.types); TypeScript checks these names for real.
/* eslint-disable import/namespace */
import * as Notifications from 'expo-notifications';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, Platform } from 'react-native';
import { api, type Alert, type Device } from './api';
import { alertText, t } from './i18n';
import { getCache, setCache } from './storage';

export const CHANNEL = 'flood-alerts';
/** Warning and Critical: the siren, played as an alarm so silent and vibrate mode do not mute it. */
export const ALARM_CHANNEL = 'flood-alarm';
const SIREN = 'flood_siren.wav';
const PREFS = 'push_prefs';
const LAST = 'last_alert_id';
const EVERY_MS = 15_000;

export interface PushPrefs { enabled: boolean; criticalOnly: boolean; asked: boolean; loudAlarm: boolean }
const DEFAULTS: PushPrefs = { enabled: false, criticalOnly: false, asked: false, loudAlarm: true };

/** Why notifications cannot be shown, in words a resident understands. */
export type PushProblem = 'unsupported' | 'denied' | null;

export const pushSupported = Platform.OS === 'android' || Platform.OS === 'ios';

// show the notification even while the app is on screen
if (pushSupported) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

/**
 * The two Android channels. They must exist before Android 13 asks for permission. A channel's sound cannot change
 * after it is created, which is why the alarm has its own channel.
 * - flood-alarm: the siren on the ALARM audio stream. Android plays alarms even in silent and vibrate mode, at the alarm
 *   volume. (Do Not Disturb set to block alarms, or alarm volume at zero, still silences it.)
 * - flood-alerts: a normal notification sound, for back to normal and sensor status, and when the loud alarm is off.
 */
async function ensureChannels() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(ALARM_CHANNEL, {
    name: t('n.channelAlarm'),
    description: t('n.channelAlarmBody'),
    importance: Notifications.AndroidImportance.MAX,
    sound: SIREN,
    audioAttributes: { usage: Notifications.AndroidAudioUsage.ALARM, contentType: Notifications.AndroidAudioContentType.SONIFICATION },
    vibrationPattern: [0, 700, 300, 700, 300, 700],
    enableVibrate: true,
    lightColor: '#DC2626',
    bypassDnd: true,
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
  });
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: t('n.channel'),
    description: t('n.channelBody'),
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 400, 250, 400],
    lightColor: '#2563EB',
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    sound: 'default',
  });
}

export const loadPrefs = async (): Promise<PushPrefs> => ({ ...DEFAULTS, ...((await getCache<Partial<PushPrefs>>(PREFS)) ?? {}) });
const savePrefs = (p: PushPrefs) => setCache(PREFS, p);

/** Turns notifications on (asking Android for permission if needed) or changes which alerts are shown. */
export async function enablePush(criticalOnly: boolean, loudAlarm?: boolean): Promise<{ prefs: PushPrefs; problem: PushProblem }> {
  const prev = await loadPrefs();
  if (!pushSupported) return { prefs: { ...prev, asked: true }, problem: 'unsupported' };
  try {
    await ensureChannels();
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
    const prefs = { enabled: status === 'granted', criticalOnly, asked: true, loudAlarm: loudAlarm ?? prev.loudAlarm };
    await savePrefs(prefs);
    return { prefs, problem: status === 'granted' ? null : 'denied' };
  } catch {
    const prefs = { ...prev, asked: true, enabled: false };
    await savePrefs(prefs);
    return { prefs, problem: 'denied' };
  }
}

export async function disablePush(): Promise<{ prefs: PushPrefs; problem: PushProblem }> {
  const prefs = { ...(await loadPrefs()), enabled: false, asked: true };
  await savePrefs(prefs);
  return { prefs, problem: null };
}

/** Remembers that the first-run prompt was answered "Not now", so it is not shown again. */
export async function markAsked() { await savePrefs({ ...(await loadPrefs()), asked: true }); }

/** If the person blocked notifications in Android settings since, show alerts as off. */
export async function checkPermission(p: PushPrefs): Promise<PushPrefs> {
  if (!p.enabled || !pushSupported) return p;
  try {
    const { status } = await Notifications.getPermissionsAsync();
    if (status === 'granted') return p;
    const off = { ...p, enabled: false };
    await savePrefs(off);
    return off;
  } catch { return p; }
}

export const openPhoneSettings = () => Linking.openSettings().catch(() => undefined);

export const problemText = (p: Exclude<PushProblem, null>) => (p === 'unsupported' ? t('pa.unsupported') : t('pa.denied'));

async function show(a: Alert, d: Device | undefined, loud: boolean) {
  const flood = a.kind === 'critical' || a.kind === 'warning';
  const alarm = flood && loud;
  const code = d?.code ?? a.message.split(' ')[0] ?? '';
  const titleKey = ({ critical: 'n.critical', warning: 'n.warning', recovered: 'n.recovered', offline: 'n.offline', online: 'n.online' } as const)[a.kind];
  const tail = a.kind === 'critical' ? t('n.tailCritical') : a.kind === 'warning' ? t('n.tailWarning') : '';
  await Notifications.scheduleNotificationAsync({
    content: {
      title: `${titleKey ? t(titleKey) : 'Smart Flood Watch'}${code ? ` · ${code}` : ''}`,
      body: `${alertText(a, d)}.${tail}`.replace('..', '.'),
      data: { device_id: a.device_id, kind: a.kind, alert_id: a.id },
      sound: alarm ? SIREN : 'default',
      priority: flood ? Notifications.AndroidNotificationPriority.MAX : Notifications.AndroidNotificationPriority.DEFAULT,
      ...(a.kind === 'critical' ? { sticky: false, autoDismiss: true } : {}),
    },
    trigger: { channelId: alarm ? ALARM_CHANNEL : CHANNEL },
  });
}

/**
 * While the app runs and notifications are on, checks for new alerts every 15 s (and right away when the app comes
 * back to the front) and shows a notification for each new one the person chose. Alerts from before the phone
 * started watching are never replayed.
 */
export function useAlertNotifications(prefs: PushPrefs | null) {
  const busy = useRef(false);
  const on = !!prefs?.enabled && pushSupported;
  const criticalOnly = !!prefs?.criticalOnly;
  const loud = prefs?.loudAlarm !== false;

  const check = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const list = await api.alerts(30);
      const newest = list.reduce((m, a) => Math.max(m, a.id), 0);
      const last = await getCache<number>(LAST);
      if (last == null) { await setCache(LAST, newest); return; }
      const fresh = list.filter((a) => a.id > last).sort((x, y) => x.id - y.id)
        .filter((a) => (criticalOnly ? a.kind === 'critical' : ['warning', 'critical', 'recovered', 'offline', 'online'].includes(a.kind)));
      // never flood the phone: at most three at once, the most recent ones
      if (fresh.length) {
        // the wall's code and lines, for the notification text in the chosen language
        const devices = await api.devices().catch(() => [] as Device[]);
        for (const a of fresh.slice(-3)) await show(a, devices.find((d) => d.id === a.device_id), loud);
      }
      if (newest > last) await setCache(LAST, newest);
    } catch { /* offline or server asleep: try again on the next check */ }
    finally { busy.current = false; }
  }, [criticalOnly, loud]);

  useEffect(() => {
    if (!on) return;
    check();
    const t = setInterval(check, EVERY_MS);
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') check(); });
    return () => { clearInterval(t); sub.remove(); };
  }, [on, check]);
}

/** Calls `onOpen(deviceId)` when someone taps a flood alert, including the tap that opened the app. */
export function useAlertTaps(onOpen: (deviceId: string | null) => void) {
  useEffect(() => {
    if (!pushSupported) return;
    const read = (r: Notifications.NotificationResponse | null) => {
      if (!r || r.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
      const id = r.notification.request.content.data?.device_id;
      onOpen(typeof id === 'string' ? id : null);
    };
    Notifications.getLastNotificationResponseAsync().then((r) => { read(r); Notifications.clearLastNotificationResponseAsync().catch(() => undefined); }).catch(() => undefined);
    const sub = Notifications.addNotificationResponseReceivedListener(read);
    return () => sub.remove();
  }, [onOpen]);
}

/** The phone's alert preferences, for screens that need them. */
export function usePushPrefs() {
  const [prefs, setPrefs] = useState<PushPrefs | null>(null);
  useEffect(() => { loadPrefs().then(setPrefs); }, []);
  return [prefs, setPrefs] as const;
}
