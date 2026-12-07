// Bottom sheets: the first-run "Get flood alerts" prompt and the "Leave Smart Flood Watch?" check on Android back.
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Animated, BackHandler, Easing, Modal, Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { C, space, type } from './theme';
import { t } from './i18n';
import type { IconName } from './ui';

/** A rounded sheet that rises from the bottom over a dimmed backdrop. Tapping the backdrop or Back closes it. */
export function BottomSheet({ visible, onClose, children, reduce }: { visible: boolean; onClose: () => void; children: ReactNode; reduce?: boolean }) {
  const insets = useSafeAreaInsets();
  const t = useRef(new Animated.Value(0)).current;
  const [mounted, setMounted] = useState(visible);
  useEffect(() => {
    if (visible) setMounted(true);
    Animated.timing(t, { toValue: visible ? 1 : 0, duration: reduce ? 0 : visible ? 260 : 180, easing: visible ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic), useNativeDriver: true })
      .start(({ finished }) => { if (finished && !visible) setMounted(false); });
  }, [visible, reduce, t]);
  if (!mounted) return null;
  return (
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={onClose}>
      <Animated.View style={{ flex: 1, backgroundColor: 'rgba(1, 27, 93, 0.45)', opacity: t }}>
        <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" />
      </Animated.View>
      <Animated.View accessibilityViewIsModal
        style={{
          position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center',
          transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [360, 0] }) }],
        }}>
        <View style={{ width: '100%', maxWidth: 520, backgroundColor: C.surface, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 22, paddingTop: 10, paddingBottom: insets.bottom + 18, gap: space.md, boxShadow: '0 -8px 30px rgba(1, 27, 93, 0.18)' }}>
          <View style={{ alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: '#D5DEEA', marginBottom: 6 }} />
          {children}
        </View>
      </Animated.View>
    </Modal>
  );
}

function SheetHead({ icon, tint, ink, title, body }: { icon: IconName; tint: string; ink: string; title: string; body: string }) {
  return (
    <View style={{ alignItems: 'center', gap: 10 }}>
      <View style={{ width: 64, height: 64, borderRadius: 22, backgroundColor: tint, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon} size={30} color={ink} />
      </View>
      <Text style={[type.title, { fontSize: 21, lineHeight: 27, textAlign: 'center' }]} accessibilityRole="header">{title}</Text>
      <Text style={[type.subhead, { textAlign: 'center', color: C.muted, maxWidth: 380 }]}>{body}</Text>
    </View>
  );
}

function SheetButton({ label, onPress, kind = 'primary', icon, busy }: { label: string; onPress: () => void; kind?: 'primary' | 'quiet' | 'danger'; icon?: IconName; busy?: boolean }) {
  const bg = kind === 'primary' ? C.primary : kind === 'danger' ? '#FEF2F2' : '#EEF3FA';
  const fg = kind === 'primary' ? '#FFFFFF' : kind === 'danger' ? '#B91C1C' : C.primaryDeep;
  return (
    <Pressable onPress={onPress} disabled={busy} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ busy: !!busy }}
      style={({ pressed }) => ({ height: 52, borderRadius: 16, backgroundColor: bg, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, transform: [{ scale: pressed ? 0.98 : 1 }], opacity: pressed ? 0.92 : 1, ...(kind === 'primary' ? { boxShadow: '0 8px 20px rgba(37, 99, 235, 0.25)' } : {}) })}>
      {busy ? <ActivityIndicator color={fg} /> : <>{icon ? <Ionicons name={icon} size={18} color={fg} /> : null}<Text style={[type.headline, { color: fg }]}>{label}</Text></>}
    </Pressable>
  );
}

/** First launch: explain the alerts before Android shows its own permission popup. */
export function AlertPrimer({ visible, onAllow, onLater, busy }: { visible: boolean; onAllow: () => void; onLater: () => void; busy?: boolean }) {
  return (
    <BottomSheet visible={visible} onClose={onLater}>
      <SheetHead icon="notifications" tint={C.primarySoft} ink={C.primary} title={t('pr.title')} body={t('pr.body')} />
      <View style={{ gap: 8, paddingHorizontal: 4 }}>
        {[['warning-outline', t('pr.p1')], ['megaphone-outline', t('pr.p2')], ['phone-portrait-outline', t('pr.p3')], ['options-outline', t('pr.p4')]].map(([i, line]) => (
          <View key={line} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Ionicons name={i as IconName} size={18} color={C.primaryDeep} />
            <Text style={[type.subhead, { color: C.text, flex: 1 }]}>{line}</Text>
          </View>
        ))}
      </View>
      <View style={{ gap: 10, marginTop: 4 }}>
        <SheetButton label={t('pr.allow')} icon="notifications-outline" onPress={onAllow} busy={busy} />
        <SheetButton label={t('pr.later')} kind="quiet" onPress={onLater} />
      </View>
    </BottomSheet>
  );
}

/** Android back on the home screen: ask before leaving, and say whether alerts still arrive. */
export function ExitSheet({ visible, onStay, alertsOn }: { visible: boolean; onStay: () => void; alertsOn: boolean }) {
  return (
    <BottomSheet visible={visible} onClose={onStay}>
      <SheetHead icon="exit-outline" tint="#FEF2F2" ink="#DC2626" title={t('ex.title')} body={alertsOn ? t('ex.on') : t('ex.off')} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'center', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: alertsOn ? '#DCFCE7' : '#FEF3C7' }}>
        <Ionicons name={alertsOn ? 'notifications' : 'notifications-off-outline'} size={14} color={alertsOn ? '#15803D' : '#B45309'} />
        <Text style={[type.caption, { fontWeight: '700', color: alertsOn ? '#15803D' : '#B45309' }]}>{alertsOn ? t('ex.badgeOn') : t('ex.badgeOff')}</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 4 }}>
        <View style={{ flex: 1 }}><SheetButton label={t('ex.stay')} kind={alertsOn ? 'primary' : 'quiet'} onPress={onStay} /></View>
        <View style={{ flex: 1 }}><SheetButton label={t('ex.exit')} kind="danger" icon="exit-outline" onPress={() => BackHandler.exitApp()} /></View>
      </View>
    </BottomSheet>
  );
}

/**
 * Android back button: first goes to the home tab, then asks before leaving. Screens that open their own
 * full-screen modal handle Back themselves (the modal's onRequestClose).
 */
export function useExitGuard(atHome: boolean, goHome: () => void) {
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (asking) { setAsking(false); return true; }
      if (!atHome) { goHome(); return true; }
      setAsking(true);
      return true;
    });
    return () => sub.remove();
  }, [atHome, goHome, asking]);
  return { asking, stay: () => setAsking(false), ask: () => setAsking(true) };
}
