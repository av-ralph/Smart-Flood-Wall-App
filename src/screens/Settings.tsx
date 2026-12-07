import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { View } from 'react-native';
import { API_URL, type User } from '../api';
import { ago } from '../format';
import { C, space } from '../theme';
import type { Feed } from '../useFeed';
import { t, useLang, type Lang } from '../i18n';
import { BrandScreen, BrandTitle, Button, Row, Section, Segmented, T, s } from '../ui';
import { PhoneAlertsSection, type AlertsState } from '../alerts';
import { WaveMark } from './WaveMark';


const ROLE: Record<User['role'], string> = { admin: 'Admin', operator: 'Operator', viewer: 'Resident' };

/** Settings: grouped rows for the account, the server connection, notifications and the app. */
export function Settings({ user, feed, onAdminSignIn, now, alerts }: { user: User | null; feed: Feed; onAdminSignIn: () => void; now: number; alerts: AlertsState }) {
  const { lang, setLang } = useLang();
  const reach = feed.error
    ? { label: feed.problem === 'offline' ? t('set.phoneOffline') : t('set.notAnswering'), color: C.red }
    : { label: feed.updatedAt ? t('set.connected', { ago: ago(new Date(feed.updatedAt).toISOString(), now) }) : t('set.checking'), color: C.online };

  const line = (label: string, value: string, first = false, valueColor?: string) => (
    <Row first={first}>
      <T v="subhead">{label}</T>
      <T v="body" style={[{ flexShrink: 1, textAlign: 'right' }, valueColor ? { color: valueColor, fontWeight: '600' } : null]} numberOfLines={2}>{value}</T>
    </Row>
  );

  return (
    <BrandScreen top={<BrandTitle title={t('set.title')} subtitle={user ? `${user.name} · ${ROLE[user.role]}` : t('set.noAccount')} />}>
      <Section title={t('set.language')}>
        <View style={{ padding: space.md, gap: space.sm }}>
          <Segmented value={lang} onChange={(l: Lang) => setLang(l)} options={[{ id: 'en', label: 'English' }, { id: 'fil', label: 'Filipino' }]} />
          <T v="caption">{t('set.languageBody')}</T>
        </View>
      </Section>

      <Section title={t('set.server')}>
        <Row first>
          <View style={{ flex: 1, gap: 2 }}>
            <T v="subhead">{t('set.address')}</T>
            <T v="body" selectable numberOfLines={1}>{API_URL}</T>
          </View>
        </Row>
        {line(t('set.status'), reach.label, false, reach.color)}
        <Row>
          <Button label={t('set.checkAgain')} variant="secondary" icon="refresh" onPress={feed.refresh} busy={feed.refreshing} style={{ flex: 1 }} />
        </Row>
      </Section>

      <PhoneAlertsSection prefs={alerts.prefs} setPrefs={alerts.setPrefs} />

      <Section title={t('set.about')}>
        <Row first>
          <View style={[s.rowCenterStart, { gap: space.smd }]}>
            <WaveMark size={40} />
            <View><T v="headline">Smart Flood Watch</T><T v="caption">{t('set.version', { v: Constants.expoConfig?.version ?? '1.0.0' })}</T></View>
          </View>
        </Row>
        <Row>
          <T v="subhead" style={{ flex: 1 }}>{t('set.aboutBody')}</T>
        </Row>
      </Section>

      <Section title={t('set.forAdmins')} style={{ marginTop: space.lg }}>
        <Row first onPress={onAdminSignIn} label={t('set.adminSignIn')}>
          <Ionicons name="shield-checkmark-outline" size={20} color={C.primaryDeep} />
          <View style={{ flex: 1, gap: 2 }}>
            <T v="headline" style={{ fontSize: 15 }}>{t('set.adminSignIn')}</T>
            <T v="caption">{t('set.adminBody')}</T>
          </View>
          <Ionicons name="chevron-forward" size={18} color={C.muted} />
        </Row>
      </Section>
    </BrandScreen>
  );
}
