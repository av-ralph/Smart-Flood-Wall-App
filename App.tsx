import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, Text, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { api, ApiError, messageOf, setAuthHandlers, type Problem, type User } from './src/api';
import { Dashboard } from './src/screens/Dashboard';
import { History } from './src/screens/History';
import { Hotlines } from './src/screens/Hotlines';
import { Settings } from './src/screens/Settings';
import { NewPassword, SignIn } from './src/screens/SignIn';
import { WaveMark } from './src/screens/WaveMark';
import { getToken, setToken } from './src/storage';
import { C, space, STATUS, type } from './src/theme';
import { Button, Notice, T, type IconName } from './src/ui';
import { useFeed } from './src/useFeed';
import { LangProvider, t } from './src/i18n';
import { useAlertSetup } from './src/alerts';
import { useAlertTaps } from './src/push';
import { ExitSheet, useExitGuard } from './src/sheets';
import { AdminDevices } from './src/admin/Devices';
import { AdminHotlines } from './src/admin/Hotlines';
import { AdminOverview } from './src/admin/Overview';
import { AdminSystem } from './src/admin/System';
import { AdminUsers } from './src/admin/Users';

type Tab = 'dashboard' | 'history' | 'hotlines' | 'settings';
type TabDef<K extends string> = { id: K; label: string; icon: IconName; iconOn: IconName };
const TABS: TabDef<Tab>[] = [
  { id: 'dashboard', get label() { return t('tab.dashboard'); }, icon: 'water-outline', iconOn: 'water' },
  { id: 'history', get label() { return t('tab.history'); }, icon: 'time-outline', iconOn: 'time' },
  { id: 'hotlines', get label() { return t('tab.hotlines'); }, icon: 'call-outline', iconOn: 'call' },
  { id: 'settings', get label() { return t('tab.settings'); }, icon: 'settings-outline', iconOn: 'settings' },
];
type AdminTab = 'overview' | 'devices' | 'hotlines' | 'users' | 'system';
const ADMIN_TABS: TabDef<AdminTab>[] = [
  { id: 'overview', label: 'Overview', icon: 'grid-outline', iconOn: 'grid' },
  { id: 'devices', label: 'Devices', icon: 'hardware-chip-outline', iconOn: 'hardware-chip' },
  { id: 'hotlines', label: 'Hotlines', icon: 'call-outline', iconOn: 'call' },
  { id: 'users', label: 'Admins', icon: 'people-outline', iconOn: 'people' },
  { id: 'system', label: 'System', icon: 'options-outline', iconOn: 'options' },
];

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <LangProvider><Guard><Root /></Guard></LangProvider>
    </SafeAreaProvider>
  );
}

/** If a screen fails to draw, show a way back instead of a blank screen; the hotlines stay one tap away. */
class Guard extends Component<{ children: ReactNode }, { failed: boolean; key: number; hotlines: boolean }> {
  state = { failed: false, key: 0, hotlines: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (this.state.hotlines) return <Hotlines onBack={() => this.setState({ hotlines: false })} />;
    if (!this.state.failed) return <View key={this.state.key} style={{ flex: 1 }}>{this.props.children}</View>;
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, justifyContent: 'center', padding: space.md, gap: space.smd, width: '100%', maxWidth: 480, alignSelf: 'center' }}>
        <Notice tone="error" icon="alert-circle" title={t('app.wrong')} body={t('app.wrongBody')} />
        <Button label={t('app.restart')} icon="refresh" onPress={() => this.setState((st) => ({ failed: false, key: st.key + 1 }))} />
        <Button label={t('common.hotlines')} variant="secondary" icon="call" onPress={() => this.setState({ hotlines: true })} />
      </View>
    );
  }
}

function Root() {
  // undefined = still checking the saved session
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const [boot, setBoot] = useState<{ error: string; problem: Problem } | null>(null);
  const [mustChange, setMustChange] = useState(false);
  const [publicHotlines, setPublicHotlines] = useState(false);
  // residents never sign in; this opens the admin sign-in from Settings
  const [adminSignIn, setAdminSignIn] = useState(false);

  const signOut = useCallback(async () => { await setToken(null); setMustChange(false); setUser(null); }, []);

  const restore = useCallback(async () => {
    setBoot(null);
    if (!(await getToken())) return setUser(null);
    try {
      const me = await api.me();
      // an older resident session from before residents stopped needing accounts: forget it
      if (me.role !== 'admin') { await setToken(null); return setUser(null); }
      setUser(me);
    }
    catch (e) {
      // no signal or no server: keep the saved session and offer a retry instead of signing out
      if (e instanceof ApiError && (e.problem === 'network' || e.problem === 'offline')) setBoot({ error: messageOf(e), problem: e.problem });
      else setUser(null);
    }
  }, []);

  useEffect(() => {
    setAuthHandlers(() => { setMustChange(false); setUser(null); }, () => setMustChange(true));
    restore();
  }, [restore]);

  // the hotlines are built into the app, so they work with no server and no signal
  if (publicHotlines) return <Hotlines onBack={() => setPublicHotlines(false)} />;
  if (user === undefined) {
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, justifyContent: 'center', padding: space.md, gap: space.smd, width: '100%', maxWidth: 480, alignSelf: 'center' }}>
        <View style={{ alignItems: 'center', gap: space.smd, marginBottom: space.md }}>
          <WaveMark size={56} />
          <T v="title">Smart Flood Watch</T>
        </View>
        {boot ? (
          <>
            <Notice tone={boot.problem === 'offline' ? 'warn' : 'error'} icon={boot.problem === 'offline' ? 'wifi-outline' : 'cloud-offline-outline'}
              title={boot.problem === 'offline' ? t('common.offlineTitle') : t('common.serverDown')} body={boot.error} action={t('common.tryAgain')} onAction={restore} />
            <Button label={t('common.hotlines')} icon="call" onPress={() => setPublicHotlines(true)} />
            <Button label={t('app.signOut')} variant="secondary" onPress={signOut} />
          </>
        ) : <T v="subhead" style={{ textAlign: 'center' }}>{t('app.connecting')}</T>}
      </View>
    );
  }
  if (!user) {
    if (adminSignIn) return <SignIn onBack={() => setAdminSignIn(false)} onIn={(u) => { setAdminSignIn(false); setMustChange(u.must_change_password); setUser(u); }} />;
    // residents: straight to the water levels, no account
    return <Main user={null} onAdminSignIn={() => setAdminSignIn(true)} />;
  }
  if (mustChange || user.must_change_password) {
    return <NewPassword user={user} onSignOut={signOut} onDone={() => { setMustChange(false); setUser({ ...user, must_change_password: false }); }} />;
  }
  // the role comes from the server with the session; the server also refuses admin requests from anyone else
  return <AdminMain user={user} onSignOut={signOut} />;
}

/** True when the phone asks for less motion; animations then jump straight to their end. */
function useReduceMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduce).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => sub.remove();
  }, []);
  return reduce;
}

function Main({ user, onAdminSignIn }: { user: User | null; onAdminSignIn: () => void }) {
  const [tab, setTab] = useState<Tab>('dashboard');
  const [picked, setPicked] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const feed = useFeed();
  const reduce = useReduceMotion();
  // "12 s ago" stays true between refreshes
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 5000); return () => clearInterval(t); }, []);
  const selected = feed.devices?.find((d) => d.id === picked) ?? feed.devices?.[0] ?? null;
  const alarm = !!feed.devices?.some((d) => d.online && !d.maintenance && d.status !== 'normal');
  const alerts = useAlertSetup();
  // tapping a flood alert opens that wall on the dashboard
  useAlertTaps(useCallback((id: string | null) => { setTab('dashboard'); if (id) setPicked(id); feed.refresh(); }, [feed.refresh]));
  const exit = useExitGuard(tab === 'dashboard', useCallback(() => setTab('dashboard'), []));

  // each tab arrives with a short fade and rise
  const enter = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (reduce) { enter.setValue(1); return; }
    enter.setValue(0);
    Animated.timing(enter, { toValue: 1, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [tab, reduce, enter]);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar style="light" />
      <Animated.View style={{ flex: 1, opacity: enter, transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }}>
        {tab === 'dashboard' && <Dashboard feed={feed} selected={selected} onSelect={setPicked} now={now} onOpenHistory={() => setTab('history')} />}
        {tab === 'history' && <History devices={feed.devices} selected={selected} onSelect={setPicked} now={now} />}
        {tab === 'hotlines' && <Hotlines />}
        {tab === 'settings' && <Settings user={user} feed={feed} onAdminSignIn={onAdminSignIn} now={now} alerts={alerts} />}
      </Animated.View>
      <TabBar tabs={TABS} tab={tab} onChange={setTab} alarmOn={alarm ? 'dashboard' : null} reduce={reduce} />
      {alerts.primer}
      <ExitSheet visible={exit.asking} onStay={exit.stay} alertsOn={alerts.alertsOn} />
    </View>
  );
}

/** What an admin sees after signing in: the same app, with the tools to run the system. */
function AdminMain({ user, onSignOut }: { user: User; onSignOut: () => void }) {
  const [tab, setTab] = useState<AdminTab>('overview');
  const [now, setNow] = useState(Date.now());
  const feed = useFeed();
  const reduce = useReduceMotion();
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 5000); return () => clearInterval(t); }, []);
  const alarm = !!feed.devices?.some((d) => d.online && !d.maintenance && d.status !== 'normal');
  const alerts = useAlertSetup();
  useAlertTaps(useCallback(() => { setTab('overview'); feed.refresh(); }, [feed.refresh]));
  const exit = useExitGuard(tab === 'overview', useCallback(() => setTab('overview'), []));
  const enter = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (reduce) { enter.setValue(1); return; }
    enter.setValue(0);
    Animated.timing(enter, { toValue: 1, duration: 280, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [tab, reduce, enter]);

  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar style="light" />
      <Animated.View style={{ flex: 1, opacity: enter, transform: [{ translateY: enter.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }}>
        {tab === 'overview' && <AdminOverview feed={feed} now={now} userName={user.name} superAdmin={!!user.is_super} onOpenDevices={() => setTab('devices')} />}
        {tab === 'devices' && <AdminDevices feed={feed} now={now} />}
        {tab === 'hotlines' && <AdminHotlines />}
        {tab === 'users' && <AdminUsers me={user} now={now} />}
        {tab === 'system' && <AdminSystem user={user} now={now} onSignOut={onSignOut} alerts={alerts} />}
      </Animated.View>
      <TabBar tabs={ADMIN_TABS} tab={tab} onChange={setTab} alarmOn={alarm ? 'overview' : null} reduce={reduce} />
      {alerts.primer}
      <ExitSheet visible={exit.asking} onStay={exit.stay} alertsOn={alerts.alertsOn} />
    </View>
  );
}

/**
 * The floating bottom bar: a white rounded bar over the content, with a blue indicator that slides to the chosen tab
 * on a light spring. The active icon turns white and lifts slightly.
 */
function TabBar<K extends string>({ tabs, tab, onChange, alarmOn, reduce }: { tabs: TabDef<K>[]; tab: K; onChange: (t: K) => void; alarmOn: K | null; reduce: boolean }) {
  const insets = useSafeAreaInsets();
  const [width, setWidth] = useState(0);
  const x = useRef(new Animated.Value(0)).current;
  const index = tabs.findIndex((t) => t.id === tab);
  const slot = width ? (width - 12) / tabs.length : 0;

  useEffect(() => {
    if (!slot) return;
    const to = index * slot;
    if (reduce) x.setValue(to);
    else Animated.spring(x, { toValue: to, useNativeDriver: true, damping: 15, stiffness: 170, mass: 0.9 }).start();
  }, [index, slot, reduce, x]);

  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: space.md, paddingBottom: insets.bottom + space.smd, alignItems: 'center' }}>
      <View
        accessibilityRole="tablist"
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={{ width: '100%', maxWidth: 520, height: 68, padding: 6, borderRadius: 24, backgroundColor: C.surface, flexDirection: 'row', boxShadow: '0 10px 30px rgba(15, 23, 42, 0.10), 0 1px 3px rgba(15, 23, 42, 0.06)' }}
      >
        {slot ? (
          <Animated.View pointerEvents="none" style={{ position: 'absolute', top: 6, bottom: 6, left: 6, width: slot, borderRadius: 18, backgroundColor: C.primary, transform: [{ translateX: x }] }} />
        ) : null}
        {tabs.map((t) => (
          <TabButton key={t.id} t={t} on={tab === t.id} onPress={() => onChange(t.id)} alarm={t.id === alarmOn} reduce={reduce} />
        ))}
      </View>
    </View>
  );
}

function TabButton({ t, on, onPress, alarm, reduce }: { t: TabDef<string>; on: boolean; onPress: () => void; alarm: boolean; reduce: boolean }) {
  const lift = useRef(new Animated.Value(on ? 1 : 0)).current;
  useEffect(() => {
    if (reduce) lift.setValue(on ? 1 : 0);
    else Animated.spring(lift, { toValue: on ? 1 : 0, useNativeDriver: true, damping: 12, stiffness: 200 }).start();
  }, [on, reduce, lift]);
  const color = on ? '#FFFFFF' : C.muted;
  return (
    <Pressable onPress={onPress} accessibilityRole="tab" accessibilityState={{ selected: on }}
      accessibilityLabel={alarm ? `${t.label}, a wall is above Warning` : t.label}
      style={({ pressed }) => ({ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, opacity: pressed ? 0.75 : 1 })}>
      <Animated.View style={{ transform: [{ translateY: lift.interpolate({ inputRange: [0, 1], outputRange: [0, -1] }) }, { scale: lift.interpolate({ inputRange: [0, 1], outputRange: [1, 1.08] }) }] }}>
        <Ionicons name={on ? t.iconOn : t.icon} size={22} color={color} />
        {alarm ? <View style={{ position: 'absolute', right: -5, top: -3, width: 10, height: 10, borderRadius: 5, backgroundColor: STATUS.critical.fill, borderWidth: 2, borderColor: on ? C.primary : C.surface }} /> : null}
      </Animated.View>
      <Text style={[type.caption, { fontSize: 11, lineHeight: 14, fontWeight: '600', color }]}>{t.label}</Text>
    </Pressable>
  );
}
